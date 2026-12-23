// Sign in with Google, with a stand-in for the browser and for Google. The small server the
// browser comes back to is the real one.

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { builtInClient, freshAccessToken, signInWithGoogle } from './googleAuth';

const client = { id: 'made-up.apps.googleusercontent.com', secret: 'made-up-secret' };
const SEND = 'https://www.googleapis.com/auth/gmail.send';

const idToken = (email: string) =>
  ['x', Buffer.from(JSON.stringify({ email })).toString('base64url'), 'x'].join('.');

const good = {
  access_token: 'access',
  refresh_token: 'refresh',
  scope: `openid https://www.googleapis.com/auth/userinfo.email ${SEND}`,
  id_token: idToken('dispatch@example.com'),
};

function rig(answer: unknown = good, status = 200) {
  const asked: URLSearchParams[] = [];
  const pages: Array<{ status: number; text: string }> = [];
  let page: URL | undefined;
  const visit = async (query: Record<string, string>) => {
    const back = new URL(page!.searchParams.get('redirect_uri')!);
    back.search = new URLSearchParams(query).toString();
    const response = await fetch(back);
    pages.push({ status: response.status, text: await response.text() });
  };
  const stop = new AbortController();
  const start = (
    inBrowser: (state: string) => Promise<void> | void,
    timeoutMs?: number,
    google: typeof fetch = (async (_url, init) => {
      asked.push(init!.body as URLSearchParams);
      return Response.json(answer, { status });
    }) as typeof fetch,
  ) =>
    signInWithGoogle({
      client,
      signal: stop.signal,
      timeoutMs,
      fetch: google,
      openBrowser: async (url) => {
        page = new URL(url);
        void inBrowser(page.searchParams.get('state')!);
      },
    });
  return { asked, pages, visit, start, stop, page: () => page! };
}

describe('signing in with Google', () => {
  it('asks only to send email, proves the answer is its own, and gives back the account', async () => {
    const r = rig();
    const account = await r.start((state) => r.visit({ state, code: 'one-time' }));
    expect(account).toEqual({ address: 'dispatch@example.com', refreshToken: 'refresh' });

    const query = r.page().searchParams;
    expect(r.page().origin).toBe('https://accounts.google.com');
    expect(query.get('scope')).toBe(`openid email ${SEND}`);
    expect(query.get('redirect_uri')).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(query.get('access_type')).toBe('offline');
    expect(query.get('code_challenge_method')).toBe('S256');

    const asked = r.asked[0]!;
    expect(asked.get('code')).toBe('one-time');
    expect(asked.get('redirect_uri')).toBe(query.get('redirect_uri'));
    expect(createHash('sha256').update(asked.get('code_verifier')!).digest('base64url')).toBe(
      query.get('code_challenge'),
    );
    await expect.poll(() => r.pages[0]?.text).toContain('You are signed in');
    // The small server is gone afterwards.
    await expect(fetch(query.get('redirect_uri')!)).rejects.toThrow();
  });

  it('ignores a visit that does not carry its own state, and keeps waiting', async () => {
    const r = rig();
    const account = await r.start(async (state) => {
      await r.visit({ state: 'someone-else', code: 'planted' });
      await r.visit({});
      await r.visit({ state, code: 'mine' });
    });
    expect(account.address).toBe('dispatch@example.com');
    expect(r.asked.map((one) => one.get('code'))).toEqual(['mine']);
    expect(r.pages.slice(0, 2).map((one) => one.status)).toEqual([404, 404]);
  });

  it.each([
    ['the person says no', { error: 'access_denied' }, good, 200, 'denied'],
    ['Google reports something else', { error: 'server_error' }, good, 200, 'failed'],
    [
      'sending email was unticked',
      { code: 'c' },
      { ...good, scope: 'openid' },
      200,
      'no-permission',
    ],
    ['the code is no good', { code: 'c' }, { error: 'invalid_grant' }, 400, 'failed'],
    ['the app is not registered', { code: 'c' }, { error: 'invalid_client' }, 401, 'not-set-up'],
    ['no address comes back', { code: 'c' }, { ...good, id_token: 'odd' }, 200, 'failed'],
  ])(
    'when %s, nobody is signed in and the browser says so',
    async (_n, back, answer, status, code) => {
      const r = rig(answer, status);
      await expect(
        r.start((state) => r.visit({ state, ...(back as Record<string, string>) })),
      ).rejects.toMatchObject({ code });
      await expect.poll(() => r.pages[0]?.text).toContain('You are not signed in');
    },
  );

  it('stops when the person cancels, takes too long, or has no browser', async () => {
    const cancelled = rig();
    await expect(cancelled.start(() => cancelled.stop.abort())).rejects.toMatchObject({
      code: 'cancelled',
    });
    await expect(rig().start(() => undefined, 20)).rejects.toMatchObject({ code: 'timed-out' });
    await expect(
      signInWithGoogle({
        client,
        signal: new AbortController().signal,
        openBrowser: () => Promise.reject(new Error('no browser')),
      }),
    ).rejects.toMatchObject({ code: 'no-browser' });
  });
});

describe('a fresh pass', () => {
  const answering = (body: unknown, status: number) =>
    (async () => Response.json(body, { status })) as typeof fetch;

  it('tells an ended sign-in from Google being out of reach', async () => {
    expect(await freshAccessToken(client, 'r', answering({ access_token: 'a' }, 200))).toBe('a');
    await expect(
      freshAccessToken(client, 'r', answering({ error: 'invalid_grant' }, 400)),
    ).rejects.toMatchObject({ code: 'signed-out' });
    await expect(freshAccessToken(client, 'r', answering({}, 503))).rejects.toMatchObject({
      code: 'failed',
    });
    await expect(
      freshAccessToken(client, 'r', () => Promise.reject(new Error('offline'))),
    ).rejects.toMatchObject({ code: 'offline' });
  });
});

describe('the app’s registration with Google', () => {
  it('is only there when the app was built with a client ID', () => {
    expect(builtInClient('', '')).toBeNull();
    expect(builtInClient('odd', 'x')).toBeNull();
    expect(builtInClient(` ${client.id} `, client.secret)).toEqual(client);
  });
});
