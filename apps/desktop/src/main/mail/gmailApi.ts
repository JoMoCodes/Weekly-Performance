// Sends email through Gmail for a person who signed in with Google. It stands in for the
// email server connection (mailer.ts), so the reports and the test email do not care which of
// the two they go through. nodemailer still writes the message; Gmail's own web address takes it.

import nodemailer from 'nodemailer';
import { freshAccessToken, type GoogleClient } from './googleAuth';
import { GoogleProblem } from './googleProblem';
import { mailOptions, type MailMessage, type MailTransport } from './mailer';

const SEND_URL =
  'https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media';
const SEND_MS = 120_000;

/** The whole message as it travels. The hidden copy stays in it: Gmail reads it and takes it out. */
export async function writeMessage(message: MailMessage): Promise<Buffer> {
  const writer = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    newline: 'windows',
  });
  const written = await writer.sendMail(mailOptions(message));
  return written.message as Buffer;
}

/** What Gmail's answer means. Its own words are looked at but never passed on. */
async function problemIn(response: Response): Promise<GoogleProblem> {
  const answer = (await response.json().catch(() => null)) as {
    error?: { message?: unknown; errors?: Array<{ reason?: unknown }> };
  } | null;
  const words = String(answer?.error?.message ?? '');
  const reason = String(answer?.error?.errors?.[0]?.reason ?? '');
  const { status } = response;
  if (status === 401) return new GoogleProblem('signed-out');
  if (status === 429 || /limit/i.test(reason)) return new GoogleProblem('limit');
  if (/mail service not enabled/i.test(words)) return new GoogleProblem('no-mailbox');
  if (status === 403) {
    if (reason === 'domainPolicy') return new GoogleProblem('blocked');
    if (reason === 'accessNotConfigured') return new GoogleProblem('not-set-up');
    if (reason === 'insufficientPermissions') return new GoogleProblem('no-permission');
  }
  if (status === 400 && /invalid (to|bcc|cc) header|recipient/i.test(words)) {
    return new GoogleProblem('bad-address');
  }
  return new GoogleProblem('failed');
}

export function gmailTransport(
  client: GoogleClient,
  refreshToken: string,
  send: typeof fetch = fetch,
): MailTransport {
  let pass: string | null = null;
  /** Once Google has signed the app out, the rest of a batch is not tried. */
  let over: GoogleProblem | null = null;

  async function renew(): Promise<string> {
    try {
      pass = await freshAccessToken(client, refreshToken, send);
      return pass;
    } catch (error) {
      if (error instanceof GoogleProblem && error.code === 'signed-out') over = error;
      throw error;
    }
  }

  async function post(raw: Buffer, token: string): Promise<Response> {
    try {
      return await send(SEND_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'message/rfc822' },
        body: new Uint8Array(raw),
        signal: AbortSignal.timeout(SEND_MS),
      });
    } catch (error) {
      const late = error instanceof Error && error.name === 'TimeoutError';
      throw new GoogleProblem(late ? 'no-answer' : 'offline');
    }
  }

  return {
    verify: async () => {
      await renew();
    },
    send: async (message) => {
      if (over) throw over;
      const raw = await writeMessage(message);
      let response = await post(raw, pass ?? (await renew()));
      // The pass ran out part way through a long batch: get a new one and try once more.
      // A 401 means Gmail did not take the message, so it cannot go out twice.
      if (response.status === 401) response = await post(raw, await renew());
      if (!response.ok) {
        const problem = await problemIn(response);
        if (problem.code === 'signed-out') over = problem;
        throw problem;
      }
    },
    close: () => {
      pass = null;
    },
  };
}
