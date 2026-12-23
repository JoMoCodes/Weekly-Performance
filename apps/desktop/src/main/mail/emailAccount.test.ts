// The app's one email account: the twin of Route Sheet Distributor's email settings test, against
// this app's settings file and its sealed app password. The computer's safe storage is a stand-in.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mergeSettings, type AppSettings } from '../../shared/settings';
import { SettingsFile } from '../settingsFile';
import { EmailAccount, type GoogleMail, type Sealer } from './emailAccount';
import { GoogleProblem } from './googleProblem';
import type { MailMessage } from './mailer';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'weekly-email-account-'));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const sealer = (available = true): Sealer => ({
  isEncryptionAvailable: () => available,
  encryptString: (plain) => Buffer.from(`enc:${Buffer.from(plain).toString('base64')}`),
  decryptString: (sealed) => {
    const text = sealed.toString();
    if (!text.startsWith('enc:')) throw new Error('not ours');
    return Buffer.from(text.slice(4), 'base64').toString();
  },
});

function account(file: SettingsFile, settings: () => AppSettings, available = true) {
  return new EmailAccount({
    settings: () => settings().email,
    mainOnly: () => file.getMainOnly(),
    updateMainOnly: (change) => void file.updateMainOnly(change),
    sealer: sealer(available),
    transport: () => {
      throw new Error('no network in this test');
    },
    google: null,
    log: () => undefined,
  });
}

describe('the email account', () => {
  it('Email settings: App Password is stored encrypted, Gmail spaces removed, unreadable blobs count as not set', () => {
    const where = path.join(folder, 'settings.json');
    const file = new SettingsFile(where);
    let settings = file.load();
    const mail = account(file, () => settings);
    expect(mail.problem()).toMatch(/from address/);

    settings = mergeSettings(settings, {
      email: { fromAddress: 'dispatch@example.com', fromName: 'Dispatch' },
    });
    file.save(settings);
    const status = mail.setPassword('abcd efgh ijkl mnop');
    expect(status).toEqual({
      passwordSaved: true,
      canSeal: true,
      google: { available: false, state: 'off', address: null },
    });
    expect(mail.problem()).toBeNull();
    // The password is never handed back: only whether one is saved.
    expect(JSON.stringify(status)).not.toContain('abcd');
    const raw = readFileSync(where, 'utf8');
    expect(raw).not.toContain('abcd');
    expect(raw).not.toContain('abcdefghijklmnop');
    expect(mail.password()).toBe('abcdefghijklmnop');

    // Saving the other settings keeps the saved password.
    settings = mergeSettings(settings, { email: { fromName: 'Dispatch 2' } });
    file.save(settings);
    expect(mail.password()).toBe('abcdefghijklmnop');

    // Sealed on another computer: it counts as not set.
    file.updateMainOnly((kept) => ({
      ...kept,
      emailPasswordSealed: Buffer.from('from-another-pc').toString('base64'),
    }));
    expect(mail.status().passwordSaved).toBe(false);
    expect(mail.problem()).toMatch(/app password/);

    mail.setPassword('x');
    expect(mail.status().passwordSaved).toBe(true);
    expect(mail.setPassword('').passwordSaved).toBe(false);
    expect(() => account(file, () => settings, false).setPassword('x')).toThrow(
      /can't keep the password safe/,
    );
  });

  it('is the one setup: an older settings file’s weekly performance email comes up to the top', () => {
    const where = path.join(folder, 'settings.json');
    const older = {
      theme: 'light',
      performance: { email: { fromAddress: 'dispatch@example.com', smtpPort: 465 } },
    };
    const io = { read: () => older, write: () => true };
    const settings = new SettingsFile(where, io).load();
    expect(settings.email).toMatchObject({ fromAddress: 'dispatch@example.com', smtpPort: 465 });
    // The copy under performance stays equal, for the pages that still read it there.
    expect(settings.performance.email).toEqual(settings.email);
    // Once the top one is saved, it is the one that counts.
    const later = mergeSettings(settings, { email: { fromName: 'Dispatch' } });
    const reread = mergeSettings(mergeSettings(settings, {}), JSON.parse(JSON.stringify(later)));
    expect(reread.email.fromName).toBe('Dispatch');
    // A page that still sends the email under performance changes the same setup.
    const fromPage = mergeSettings(later, {
      performance: { email: { bccAddress: 'lead@example.com' } },
    });
    expect(fromPage.email.bccAddress).toBe('lead@example.com');
    expect(fromPage.email.fromName).toBe('Dispatch');
  });
});

describe('sending through Google', () => {
  /** An account whose Google is a stand-in, with what it was asked to do. */
  function rig(options: { canSeal?: boolean; settingsJson?: unknown } = {}) {
    const where = path.join(folder, 'settings.json');
    const file = new SettingsFile(where);
    let settings = file.load();
    const sent: MailMessage[] = [];
    const usedTokens: string[] = [];
    const smtp: string[] = [];
    const logs: string[] = [];
    const google: { signIn: GoogleMail['signIn']; fail: GoogleProblem | null } = {
      signIn: async () => ({ address: 'dispatch@example.com', refreshToken: 'refresh-one' }),
      fail: null,
    };
    const mailOverGoogle: GoogleMail = {
      signIn: (signal) => google.signIn(signal),
      transport: (token) => {
        usedTokens.push(token);
        const go = async () => {
          if (google.fail) throw google.fail;
        };
        return {
          verify: go,
          send: async (message) => {
            await go();
            sent.push(message);
          },
          close: () => undefined,
        };
      },
    };
    const mail = new EmailAccount({
      settings: () => settings.email,
      mainOnly: () => file.getMainOnly(),
      updateMainOnly: (change) => void file.updateMainOnly(change),
      sealer: sealer(options.canSeal ?? true),
      transport: (config) => {
        smtp.push(config.username);
        return {
          verify: async () => undefined,
          send: async () => undefined,
          close: () => undefined,
        };
      },
      google: mailOverGoogle,
      log: (line) => logs.push(line),
    });
    const set = (email: Partial<AppSettings['email']>) => {
      settings = mergeSettings(settings, { email });
      file.save(settings);
    };
    return { where, mail, google, sent, usedTokens, smtp, logs, set };
  }

  it('signs in, keeps the sign-in sealed, and sends as that account', async () => {
    const { where, mail, sent, usedTokens, smtp, logs, set } = rig();
    expect(mail.problem()).toMatch(/sign in with Google, or add an app password/);
    set({ fromAddress: 'old@example.com', fromName: 'Dispatch' });
    const result = await mail.signInWithGoogle();
    expect(result).toEqual({
      problem: null,
      status: {
        passwordSaved: false,
        canSeal: true,
        google: { available: true, state: 'signed-in', address: 'dispatch@example.com' },
      },
    });
    expect(readFileSync(where, 'utf8')).not.toContain('refresh-one');
    expect(new SettingsFile(where).load()).not.toHaveProperty('googleSignIn');
    expect(mail.ready()).toBe(true);
    // No server, port or app password is needed, and the test goes to the account itself.
    expect(await mail.sendTest(undefined)).toEqual({ sent: true, problem: null });
    expect(usedTokens).toEqual(['refresh-one']);
    expect(smtp).toEqual([]);
    expect(sent[0]!.from).toEqual({ name: 'Dispatch', address: 'dispatch@example.com' });
    expect(sent[0]!.to.address).toBe('dispatch@example.com');
    expect(logs.join('\n')).not.toMatch(/@|refresh-one/);
  });

  it('stops when Google ends the sign-in, and never falls back to the app password', async () => {
    const { mail, google, smtp, set } = rig();
    set({ fromAddress: 'old@example.com' });
    mail.setPassword('backup');
    await mail.signInWithGoogle();
    google.fail = new GoogleProblem('signed-out');
    const test = await mail.sendTest('me@example.com');
    expect(test).toMatchObject({ sent: false });
    expect(test.problem).toMatch(/sign in with Google again/);
    expect(mail.status().google).toEqual({
      available: true,
      state: 'expired',
      address: 'dispatch@example.com',
    });
    expect(() => mail.open()).toThrow(/Google has signed the app out/);
    expect(smtp).toEqual([]);

    // Signing out is the person's own choice to go back to the app password.
    expect(mail.signOutOfGoogle().google.state).toBe('off');
    expect(await mail.sendTest(undefined)).toEqual({ sent: true, problem: null });
    expect(smtp).toEqual(['old@example.com']);
  });

  it('keeps the sign-in after a problem that is not about it', async () => {
    const { mail, google } = rig();
    await mail.signInWithGoogle();
    google.fail = new GoogleProblem('offline');
    expect((await mail.sendTest(undefined)).problem).toMatch(/could not reach Google/);
    expect(mail.status().google.state).toBe('signed-in');
  });

  it('a newer sign-in is not undone by an older connection that Google ended', async () => {
    const { mail, google } = rig();
    await mail.signInWithGoogle();
    const { transport } = mail.open();
    google.signIn = async () => ({ address: 'dispatch@example.com', refreshToken: 'refresh-two' });
    await mail.signInWithGoogle();
    google.fail = new GoogleProblem('signed-out');
    await expect(transport.verify()).rejects.toThrow();
    expect(mail.status().google.state).toBe('signed-in');
  });

  it('a stopped or failed sign-in changes nothing', async () => {
    const { mail, google } = rig();
    google.signIn = (signal) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(new GoogleProblem('cancelled'))),
      );
    const first = mail.signInWithGoogle();
    const second = mail.signInWithGoogle();
    expect((await first).problem).toBeNull();
    mail.cancelGoogleSignIn();
    expect(await second).toMatchObject({ problem: null, status: { google: { state: 'off' } } });

    google.signIn = async () => {
      throw new GoogleProblem('denied');
    };
    expect((await mail.signInWithGoogle()).problem).toMatch(/turned down/);
    expect(mail.status().google.state).toBe('off');
  });

  it('does not sign in when the computer cannot seal it', async () => {
    await expect(rig({ canSeal: false }).mail.signInWithGoogle()).rejects.toThrow(
      /keep the sign-in safe/,
    );
  });

  it('checks the hidden copy address with Google too', async () => {
    const { mail, set } = rig();
    await mail.signInWithGoogle();
    set({ bccAddress: 'nope', smtpHost: '' });
    expect(mail.problem()).toBe('The BCC address "nope" is not a valid email address.');
  });
});
