// Sign in with Google, at the top of the Email part of Settings. The sign-in itself happens in the
// person's web browser; this only starts it, waits for it, and says which account is signed in.

import { useState } from 'react';
import type { EmailStatus } from '../../../shared/performance';
import { call, explain } from '../../lib/channels';
import { Button } from '../../ui/button';

/** Google's own "G". Their rules for the button ask for it in these colours, on white. */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function GoogleSignIn({
  google,
  onStatus,
}: {
  google: EmailStatus['google'];
  onStatus(status: EmailStatus): void;
}) {
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function signIn() {
    setWaiting(true);
    setProblem(null);
    const reply = await call('performance:google-sign-in');
    setWaiting(false);
    if (!reply.ok) {
      setProblem(explain(reply));
      return;
    }
    onStatus(reply.value.status);
    setProblem(reply.value.problem);
  }

  async function signOut() {
    setProblem(null);
    const reply = await call('performance:google-sign-out');
    if (reply.ok) onStatus(reply.value);
    else setProblem(explain(reply));
  }

  return (
    <div className="mb-5" data-testid="google-sign-in">
      <p className="m-0 text-sm" data-testid="google-status">
        {google.state === 'signed-in' ? (
          <>
            Signed in with Google. The app sends email from <strong>{google.address}</strong>.
          </>
        ) : google.state === 'expired' ? (
          <span className="problem" role="alert">
            Google has signed the app out of {google.address}. No email can be sent until you sign
            in again.
          </span>
        ) : (
          'Sign in once, and the app can send the reports for you. It can only send email. It cannot read your mail.'
        )}
      </p>
      <div className="row-of-buttons mt-2">
        {google.state !== 'signed-in' && google.available ? (
          <Button
            onClick={() => void signIn()}
            disabled={waiting}
            className="border-[#747775] bg-white text-[#1f1f1f]"
            data-testid="google-start"
          >
            <GoogleLogo />
            Sign in with Google
          </Button>
        ) : null}
        {waiting ? (
          <Button
            variant="ghost"
            onClick={() => void call('performance:google-cancel')}
            data-testid="google-cancel"
          >
            Cancel
          </Button>
        ) : google.state !== 'off' ? (
          <Button onClick={() => void signOut()} data-testid="google-sign-out">
            Sign out of Google
          </Button>
        ) : null}
      </div>
      {waiting ? (
        <p role="status" className="hint" data-testid="google-waiting">
          Your web browser has opened. Finish signing in there, then come back here.
        </p>
      ) : null}
      {problem ? (
        <p role="alert" className="problem mt-2 text-sm" data-testid="google-problem">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
