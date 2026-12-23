// The app's one email account (Settings > Email). It sends in one of two ways: through a Google
// account the person signed in to, or through an email server with an app password (the backup).
// Google is used from the moment someone signs in until they sign out. If Google ends the sign-in
// by itself, sending stops until they sign in again: it never switches to the app password on
// its own, because that could send from a different address.
//
// The Google sign-in and the app password are kept by the main process only, sealed by the
// computer's safe storage. The weekly reports (PerfService) send through this account. Everything that needs
// Electron or the network is handed in, so the tests run it with stand-ins.

import type { EmailStatus, GoogleSignInResult } from '../../shared/performance';
import type { EmailSettings } from '../../shared/performanceSettings';
import { ChannelRefusal } from '../channels';
import type { MainOnlySettings } from '../settingsFile';
import type { GoogleAccount } from './googleAuth';
import { GoogleProblem } from './googleProblem';
import {
  addressProblem,
  describeConnectProblem,
  describeSendProblem,
  sender,
  setupProblem,
  smtpConfig,
  type MailTransport,
  type TransportFactory,
} from './mailer';

/** The computer's safe storage for the app password (Electron's safeStorage). */
export interface Sealer {
  isEncryptionAvailable(): boolean;
  encryptString(plain: string): Buffer;
  decryptString(sealed: Buffer): string;
}

/** Google, as the account uses it. */
export interface GoogleMail {
  signIn(signal: AbortSignal): Promise<GoogleAccount>;
  transport(refreshToken: string): MailTransport;
}

export interface EmailAccountDeps {
  /** The email settings as they are now (AppSettings.email). */
  settings(): EmailSettings;
  mainOnly(): MainOnlySettings;
  updateMainOnly(change: (current: MainOnlySettings) => MainOnlySettings): void;
  sealer: Sealer;
  transport: TransportFactory;
  /** Null when this copy of the app was built without Google sign-in. */
  google: GoogleMail | null;
  /** Counts and codes only. */
  log(message: string): void;
}

export class EmailAccount {
  /** The sign-in that is waiting for the person to finish in their browser. */
  private signingIn: AbortController | null = null;

  constructor(private readonly deps: EmailAccountDeps) {}

  /** The email settings, with the Google account as the sender while one is signed in. */
  settings(): EmailSettings {
    const settings = this.deps.settings();
    const google = this.deps.mainOnly().googleSignIn;
    return google ? { ...settings, fromAddress: google.address } : settings;
  }

  private unseal(sealed: string | null | undefined): string | null {
    if (!sealed) return null;
    try {
      if (!this.deps.sealer.isEncryptionAvailable()) return null;
      const plain = this.deps.sealer.decryptString(Buffer.from(sealed, 'base64'));
      return plain === '' ? null : plain;
    } catch {
      return null;
    }
  }

  /** The saved app password, unsealed, or null (none saved, or sealed on another computer). */
  password(): string | null {
    return this.unseal(this.deps.mainOnly().emailPasswordSealed);
  }

  private googleStatus(): EmailStatus['google'] {
    const available = this.deps.google !== null;
    const kept = this.deps.mainOnly().googleSignIn;
    if (!kept) return { available, state: 'off', address: null };
    const good = available && this.unseal(kept.tokenSealed) !== null;
    return { available, state: good ? 'signed-in' : 'expired', address: kept.address };
  }

  status(): EmailStatus {
    let canSeal: boolean;
    try {
      canSeal = this.deps.sealer.isEncryptionAvailable();
    } catch {
      canSeal = false;
    }
    return { passwordSaved: this.password() !== null, canSeal, google: this.googleStatus() };
  }

  /** What is missing before an email can be sent, in plain words, or null when nothing is. */
  problem(): string | null {
    const google = this.googleStatus();
    if (google.state === 'signed-in') return addressProblem(this.settings());
    if (google.state === 'expired') {
      return new GoogleProblem(google.available ? 'signed-out' : 'not-set-up').message;
    }
    const password = this.password();
    if (google.available && password === null) {
      return 'Set up email in Settings first: sign in with Google, or add an app password.';
    }
    return setupProblem(this.deps.settings(), password);
  }

  ready(): boolean {
    return this.problem() === null;
  }

  /** Saves (or, with an empty one, forgets) the app password. Gmail's spaces are taken out. */
  setPassword(password: string): EmailStatus {
    if (password === '') {
      this.deps.updateMainOnly((kept) => ({ ...kept, emailPasswordSealed: null }));
      return this.status();
    }
    if (!this.status().canSeal) {
      throw new ChannelRefusal(
        'refused',
        "This computer can't keep the password safe, so it was not saved.",
      );
    }
    // Gmail shows the app password in groups of four; the spaces are not part of it.
    const sealed = this.deps.sealer.encryptString(password.replace(/\s+/g, '')).toString('base64');
    this.deps.updateMainOnly((kept) => ({ ...kept, emailPasswordSealed: sealed }));
    this.deps.log('email: app password saved');
    return this.status();
  }

  /**
   * Opens Google's sign-in page in the browser and waits for the person to finish there. A second
   * call starts afresh and stops the first. `problem` is null when it worked or was stopped.
   */
  async signInWithGoogle(): Promise<GoogleSignInResult> {
    const { google } = this.deps;
    if (!google) throw new ChannelRefusal('refused', new GoogleProblem('not-set-up').message);
    if (!this.status().canSeal) {
      throw new ChannelRefusal(
        'refused',
        "This computer can't keep the sign-in safe, so the app will not sign in.",
      );
    }
    this.signingIn?.abort();
    const mine = new AbortController();
    this.signingIn = mine;
    try {
      const account = await google.signIn(mine.signal);
      if (mine.signal.aborted) throw new GoogleProblem('cancelled');
      const tokenSealed = this.deps.sealer.encryptString(account.refreshToken).toString('base64');
      this.deps.updateMainOnly((kept) => ({
        ...kept,
        googleSignIn: { address: account.address, tokenSealed },
      }));
      this.deps.log('email: signed in with Google');
      return { status: this.status(), problem: null };
    } catch (error) {
      const problem = error instanceof GoogleProblem ? error : new GoogleProblem('failed');
      this.deps.log(`email: Google sign-in did not finish (${problem.code})`);
      return {
        status: this.status(),
        problem: problem.code === 'cancelled' ? null : problem.message,
      };
    } finally {
      if (this.signingIn === mine) this.signingIn = null;
    }
  }

  /** Stops waiting for a sign-in the person gave up on. */
  cancelGoogleSignIn(): void {
    this.signingIn?.abort();
  }

  /**
   * Forgets the Google sign-in on this computer; the app password, if any, is used again. Google
   * is not told to cancel it, because that would sign out the person's other computers too.
   */
  signOutOfGoogle(): EmailStatus {
    this.signingIn?.abort();
    this.deps.updateMainOnly((kept) => ({ ...kept, googleSignIn: null }));
    this.deps.log('email: signed out of Google');
    return this.status();
  }

  /** Google ended the sign-in `sealed` stood for: keep the address, so the page can say whose. */
  private googleEnded(sealed: string): void {
    this.deps.updateMainOnly((kept) =>
      // Someone may have signed in again since; that new sign-in is left alone.
      kept.googleSignIn?.tokenSealed === sealed
        ? { ...kept, googleSignIn: { ...kept.googleSignIn, tokenSealed: null } }
        : kept,
    );
    this.deps.log('email: Google ended the sign-in');
  }

  /**
   * A connection to Gmail or the email server, not yet logged in (call `verify`, and `close` when
   * done), with the settings it was made from. Refuses in plain words when the setup is not finished.
   */
  open(): { transport: MailTransport; settings: EmailSettings } {
    const settings = this.settings();
    const problem = this.problem();
    if (problem !== null) throw new ChannelRefusal('refused', problem);
    const sealed = this.deps.mainOnly().googleSignIn?.tokenSealed;
    const token = this.unseal(sealed);
    if (this.deps.google && sealed && token !== null) {
      const transport = this.deps.google.transport(token);
      const watch = async (work: Promise<void>) => {
        try {
          await work;
        } catch (error) {
          if (error instanceof GoogleProblem && error.code === 'signed-out') {
            this.googleEnded(sealed);
          }
          throw error;
        }
      };
      return {
        transport: {
          verify: () => watch(transport.verify()),
          send: (message) => watch(transport.send(message)),
          close: () => transport.close(),
        },
        settings,
      };
    }
    // `problem` said a password is saved; the empty text is only for the type.
    return {
      transport: this.deps.transport(smtpConfig(settings, this.password() ?? '')),
      settings,
    };
  }

  /** Sends Send test email's short message, to `to` or to the from address. */
  async sendTest(to: string | undefined): Promise<{ sent: boolean; problem: string | null }> {
    const { transport, settings } = this.open();
    const address = to?.trim() || settings.fromAddress.trim();
    try {
      await transport.verify();
    } catch (error) {
      transport.close();
      this.deps.log('email test: could not connect');
      return { sent: false, problem: describeConnectProblem(error) };
    }
    try {
      await transport.send({
        from: sender(settings),
        to: { name: '', address },
        subject: 'Test email from Weekly Performance',
        text:
          'This is a test message to check that the email settings work.\n\n' +
          'If you got it, the app can send email from this account.',
      });
      this.deps.log('email test: sent');
      return { sent: true, problem: null };
    } catch (error) {
      this.deps.log('email test: not sent');
      const reason = describeSendProblem(error).replace(/\.$/, '');
      return { sent: false, problem: `The test email was not sent: ${reason}.` };
    } finally {
      transport.close();
    }
  }
}
