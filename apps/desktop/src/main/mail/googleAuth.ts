// Sign in with Google, the way Google asks desktop apps to do it: the person signs in on
// Google's own page in their own browser, and Google sends the browser back to a small server
// that listens on this computer only, for this one sign-in. The app never sees the password.
// PKCE and a random `state` make sure the answer belongs to the sign-in this app started.
//
// https://developers.google.com/identity/protocols/oauth2/native-app
//
// Everything that needs the browser or the network is handed in, so the tests use stand-ins.

import { createHash, randomBytes } from 'node:crypto';
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { isEmail } from './address';
import { GoogleProblem } from './googleProblem';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
/** Send email as the person, and nothing else: it cannot read their mail. */
const SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const SCOPES = ['openid', 'email', SEND_SCOPE];
const SIGN_IN_MS = 5 * 60_000;
const ANSWER_MS = 20_000;

/** The app's own registration with Google (docs/GOOGLE-SIGN-IN.md). It is never in the repo. */
export interface GoogleClient {
  id: string;
  secret: string;
}

/**
 * The registration this copy of the app was built with, or null when it was built without one
 * (Google sign-in is then not offered). scripts/build-main.mjs writes the two values in.
 */
export function builtInClient(
  id = process.env.GOOGLE_OAUTH_CLIENT_ID,
  secret = process.env.GOOGLE_OAUTH_CLIENT_SECRET,
): GoogleClient | null {
  const clean = (id ?? '').trim();
  if (!clean.endsWith('.apps.googleusercontent.com')) return null;
  return { id: clean, secret: (secret ?? '').trim() };
}

export interface GoogleAccount {
  address: string;
  /** Lets the app ask for a fresh pass later. Kept sealed by the main process. */
  refreshToken: string;
}

export interface SignInOptions {
  client: GoogleClient;
  openBrowser(url: string): Promise<void>;
  signal: AbortSignal;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

async function askForToken(
  client: GoogleClient,
  fields: Record<string, string>,
  send: typeof fetch,
): Promise<Record<string, unknown>> {
  const body = new URLSearchParams({ client_id: client.id, ...fields });
  if (client.secret) body.set('client_secret', client.secret);
  let status: number;
  let answer: Record<string, unknown>;
  try {
    const response = await send(TOKEN_URL, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(ANSWER_MS),
    });
    status = response.status;
    answer = ((await response.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  } catch {
    throw new GoogleProblem('offline');
  }
  if (status === 200) return answer;
  if (answer.error === 'invalid_grant') throw new GoogleProblem('signed-out');
  if (['invalid_client', 'unauthorized_client', 'deleted_client'].includes(String(answer.error))) {
    throw new GoogleProblem('not-set-up');
  }
  throw new GoogleProblem('failed');
}

/** A fresh pass for sending, good for about an hour. It is only ever kept in memory. */
export async function freshAccessToken(
  client: GoogleClient,
  refreshToken: string,
  send: typeof fetch = fetch,
): Promise<string> {
  const answer = await askForToken(
    client,
    { grant_type: 'refresh_token', refresh_token: refreshToken },
    send,
  );
  if (typeof answer.access_token !== 'string') throw new GoogleProblem('failed');
  return answer.access_token;
}

/** The address inside Google's ID token. It came straight from Google, so it is only read. */
function addressIn(idToken: unknown): string | null {
  try {
    const payload = String(idToken).split('.')[1] ?? '';
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: unknown;
    };
    return isEmail(claims.email) ? String(claims.email).trim() : null;
  } catch {
    return null;
  }
}

function answerBrowser(response: ServerResponse, title: string, text: string): void {
  response.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    Connection: 'close',
  });
  response.end(
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>` +
      '<body style="font:18px system-ui;max-width:32rem;margin:15vh auto;padding:0 1rem">' +
      `<h1 style="font-size:1.6rem">${title}</h1><p>${text}</p></body></html>`,
  );
}

/** Runs one whole sign-in. Throws a GoogleProblem when it does not end with a signed-in account. */
export async function signInWithGoogle(options: SignInOptions): Promise<GoogleAccount> {
  const { client, openBrowser, signal } = options;
  const send = options.fetch ?? fetch;
  if (signal.aborted) throw new GoogleProblem('cancelled');
  const verifier = randomBytes(48).toString('base64url');
  const state = randomBytes(24).toString('base64url');
  const server = createServer();
  let timer: NodeJS.Timeout | undefined;
  let stop: (() => void) | undefined;

  try {
    // Port 0: the computer picks a free one. 127.0.0.1: nothing outside this computer can reach it.
    await new Promise<void>((resolve, reject) => {
      server.once('error', () => reject(new GoogleProblem('failed')));
      server.listen(0, '127.0.0.1', resolve);
    });
    const redirectUri = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const back = new Promise<{ query: URLSearchParams; response: ServerResponse }>(
      (resolve, reject) => {
        stop = () => reject(new GoogleProblem('cancelled'));
        signal.addEventListener('abort', stop, { once: true });
        timer = setTimeout(
          () => reject(new GoogleProblem('timed-out')),
          options.timeoutMs ?? SIGN_IN_MS,
        );
        server.on('request', (request, response) => {
          const query = new URL(request.url ?? '/', redirectUri).searchParams;
          // Anything that does not carry this sign-in's `state` is not Google's answer.
          if (request.method !== 'GET' || query.get('state') !== state) {
            response.writeHead(404, { Connection: 'close' }).end();
            return;
          }
          resolve({ query, response });
        });
      },
    );
    // It can be stopped while the browser is still opening, before anything waits for `back`.
    back.catch(() => undefined);

    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: client.id,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: SCOPES.join(' '),
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      state,
      // `offline` with `consent` is what makes Google hand over a refresh token every time.
      access_type: 'offline',
      prompt: 'select_account consent',
    }).toString();
    try {
      await openBrowser(url.href);
    } catch {
      throw new GoogleProblem('no-browser');
    }

    const { query, response } = await back;
    try {
      const account = await finish(query, redirectUri);
      answerBrowser(
        response,
        'You are signed in',
        'You can close this tab and go back to Weekly Performance.',
      );
      return account;
    } catch (error) {
      const problem = error instanceof GoogleProblem ? error : new GoogleProblem('failed');
      answerBrowser(response, 'You are not signed in', problem.message);
      throw problem;
    }
  } finally {
    clearTimeout(timer);
    if (stop) signal.removeEventListener('abort', stop);
    server.close();
  }

  async function finish(query: URLSearchParams, redirectUri: string): Promise<GoogleAccount> {
    const code = query.get('code');
    if (!code) {
      throw new GoogleProblem(query.get('error') === 'access_denied' ? 'denied' : 'failed');
    }
    let answer: Record<string, unknown>;
    try {
      answer = await askForToken(
        client,
        {
          grant_type: 'authorization_code',
          code,
          code_verifier: verifier,
          redirect_uri: redirectUri,
        },
        send,
      );
    } catch (error) {
      // Here `invalid_grant` means the one-time code was no good, not that anyone was signed out.
      if (error instanceof GoogleProblem && error.code === 'signed-out') {
        throw new GoogleProblem('failed');
      }
      throw error;
    }
    if (signal.aborted) throw new GoogleProblem('cancelled');
    // Google lets people untick single permissions, so a sign-in can work without this one.
    if (
      !String(answer.scope ?? '')
        .split(' ')
        .includes(SEND_SCOPE)
    ) {
      throw new GoogleProblem('no-permission');
    }
    const address = addressIn(answer.id_token);
    if (address === null || typeof answer.refresh_token !== 'string') {
      throw new GoogleProblem('failed');
    }
    return { address, refreshToken: answer.refresh_token };
  }
}
