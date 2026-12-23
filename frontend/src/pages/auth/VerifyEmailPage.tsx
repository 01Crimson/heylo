import { useCallback, useEffect, useState } from 'react';
import { FormError } from '@/components/forms';
import { Button } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { AuthLayout } from '@/layouts/AuthLayout';
import { logOut, refreshVerification, resendVerification } from '@/services/auth';
import { useSession } from '@/stores/session';

export default function VerifyEmailPage() {
  const { email, refresh } = useSession();
  const [message, setMessage] = useState('');
  const checking = useAction();
  const sending = useAction();
  const { run } = checking;

  const check = useCallback(
    (quiet: boolean) =>
      run(async () => {
        if (await refreshVerification()) await refresh();
        else if (!quiet) setMessage('Not confirmed yet. Open the link in the email first.');
      }),
    [run, refresh],
  );

  // Coming back from the email app checks by itself.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [check]);

  return (
    <AuthLayout
      title="Confirm your email"
      intro={
        <>
          We sent a link to <strong className="break-all text-ink">{email}</strong>. Open it, then
          come back here. It may be in your spam folder.
        </>
      }
    >
      <div className="space-y-3">
        {message && (
          <p role="status" className="rounded-2xl bg-fill px-4 py-3">
            {message}
          </p>
        )}
        <FormError>{checking.error || sending.error}</FormError>
        <Button
          variant="primary"
          size="lg"
          block
          loading={checking.pending}
          onClick={() => void check(false)}
        >
          I’ve confirmed it
        </Button>
        <Button
          size="lg"
          block
          loading={sending.pending}
          onClick={() =>
            void sending.run(async () => {
              await resendVerification();
              setMessage('Sent again. The newest link is the one that works.');
            })
          }
        >
          Send it again
        </Button>
        <Button variant="plain" block onClick={() => void logOut()}>
          Use a different account
        </Button>
      </div>
    </AuthLayout>
  );
}
