// What can go wrong with Google, as a code and the plain words the person sees. The words never
// hold an address, a token or anything Google answered.

const WORDS = {
  cancelled: 'The Google sign-in was stopped.',
  denied: 'Google sign-in was turned down, so nothing was changed.',
  'timed-out': 'Nobody finished the Google sign-in in time. Click the button to try again.',
  'no-browser': 'The app could not open your web browser for the Google sign-in.',
  'no-permission':
    'Google did not give the app permission to send email. Sign in with Google again in ' +
    'Settings, and tick the box that lets it send email.',
  'signed-out':
    'Google has signed the app out. Open Settings, go to Email, and sign in with Google again.',
  'not-set-up':
    'Google sign-in is not fully set up for this app yet. Tell whoever looks after the app, or ' +
    'use an app password for now.',
  'no-mailbox': 'This Google account has no Gmail mailbox. Sign in with one that does.',
  blocked:
    'The people who run your Google account do not let this app send email. Ask them to allow it.',
  offline: 'The app could not reach Google. Check that the computer is online and try again.',
  'no-answer':
    'Google did not answer in time. The email may still have gone, so look in your Sent folder ' +
    'before you send it again.',
  limit: 'Gmail says this account has sent too much for now. Try again later, or tomorrow.',
  'bad-address': 'Gmail refused this address',
  failed: 'Google could not do that just now. Try again in a few minutes.',
} as const;

export type GoogleProblemCode = keyof typeof WORDS;

export class GoogleProblem extends Error {
  constructor(readonly code: GoogleProblemCode) {
    super(WORDS[code]);
    this.name = 'GoogleProblem';
  }
}
