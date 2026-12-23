// Sending through Gmail, with a stand-in for Google. The message itself is written for real.

import { describe, expect, it } from 'vitest';
import { gmailTransport } from './gmailApi';
import type { MailMessage } from './mailer';

const client = { id: 'made-up.apps.googleusercontent.com', secret: '' };
const message: MailMessage = {
  from: { name: 'Dispatch', address: 'dispatch@example.com' },
  to: { name: 'Adrian Danforth', address: 'adrian@example.com' },
  bcc: 'lead@example.com',
  subject: 'Your report',
  text: 'Hello',
  html: '<p>Hello</p><img src="cid:one@weekly">',
  attachments: [
    {
      filename: 'page.png',
      content: new Uint8Array([1, 2]),
      contentType: 'image/png',
      cid: 'one@weekly',
    },
    { filename: 'report.pdf', content: new Uint8Array([3, 4]), contentType: 'application/pdf' },
  ],
};

/** Google as a list of answers to give, in order, for tokens and for messages. */
function rig(sends: Array<Response | Error>, tokens: Response[] = []) {
  const mails: Array<{ url: string; pass: string; type: string; raw: string }> = [];
  let renewed = 0;
  const google = (async (url: string, init: RequestInit) => {
    if (url.includes('oauth2')) {
      renewed++;
      return tokens.shift() ?? Response.json({ access_token: `pass-${renewed}` });
    }
    const headers = init.headers as Record<string, string>;
    mails.push({
      url,
      pass: headers.Authorization!,
      type: headers['Content-Type']!,
      raw: Buffer.from(init.body as Uint8Array).toString('utf8'),
    });
    const answer = sends.shift() ?? Response.json({ id: 'x' });
    if (answer instanceof Error) throw answer;
    return answer;
  }) as unknown as typeof fetch;
  return { transport: gmailTransport(client, 'refresh', google), mails, renewed: () => renewed };
}

const refusal = (status: number, text = '', reason = '') =>
  Response.json({ error: { message: text, errors: [{ reason }] } }, { status });

describe('sending through Gmail', () => {
  it('sends the whole message, the hidden copy too, with one pass for a batch', async () => {
    const { transport, mails, renewed } = rig([]);
    await transport.verify();
    await transport.send(message);
    await transport.send(message);
    expect(renewed()).toBe(1);
    expect(mails).toHaveLength(2);
    const { url, pass, type, raw } = mails[0]!;
    expect(url).toMatch(/^https:\/\/gmail\.googleapis\.com\/upload\/.*uploadType=media$/);
    expect([pass, type]).toEqual(['Bearer pass-1', 'message/rfc822']);
    expect(raw).toMatch(/^From: Dispatch <dispatch@example\.com>\r$/m);
    expect(raw).toMatch(/^To: Adrian Danforth <adrian@example\.com>\r$/m);
    expect(raw).toMatch(/^Bcc: lead@example\.com\r$/m);
    expect(raw).toContain('Content-ID: <one@weekly>');
    expect(raw).toContain('filename=report.pdf');
  });

  it('gets a new pass and tries once more when the old one ran out', async () => {
    const { transport, mails } = rig([refusal(401)]);
    await transport.send(message);
    expect(mails.map((one) => one.pass)).toEqual(['Bearer pass-1', 'Bearer pass-2']);
  });

  it('stops the rest of a batch once Google has ended the sign-in', async () => {
    const ended = () => Response.json({ error: 'invalid_grant' }, { status: 400 });
    const first = rig([], [ended()]);
    await expect(first.transport.verify()).rejects.toMatchObject({ code: 'signed-out' });

    const midway = rig([refusal(401)], [Response.json({ access_token: 'a' }), ended()]);
    await expect(midway.transport.send(message)).rejects.toMatchObject({ code: 'signed-out' });
    await expect(midway.transport.send(message)).rejects.toMatchObject({ code: 'signed-out' });
    expect(midway.mails).toHaveLength(1);
  });

  it.each([
    [refusal(429, 'Too many requests: User-rate limit exceeded (Mail sending)'), 'limit'],
    [refusal(403, 'Rate Limit Exceeded', 'userRateLimitExceeded'), 'limit'],
    [refusal(403, '', 'domainPolicy'), 'blocked'],
    [refusal(403, '', 'accessNotConfigured'), 'not-set-up'],
    [refusal(403, '', 'insufficientPermissions'), 'no-permission'],
    [refusal(400, 'Mail service not enabled', 'failedPrecondition'), 'no-mailbox'],
    [refusal(400, 'Invalid To header', 'invalidArgument'), 'bad-address'],
    [refusal(500, 'Backend Error', 'backendError'), 'failed'],
    [new Error('no network'), 'offline'],
    [new DOMException('late', 'TimeoutError'), 'no-answer'],
  ])('says what went wrong, and does not send again (%#: %s)', async (answer, code) => {
    const { transport, mails } = rig([answer]);
    await expect(transport.send(message)).rejects.toMatchObject({ code });
    expect(mails).toHaveLength(1);
  });
});
