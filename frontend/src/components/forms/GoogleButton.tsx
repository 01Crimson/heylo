import { useAction } from '@/hooks/useAction';
import { Button } from '@/components/ui';
import { logInWithGoogle } from '@/services/auth';
import { hasGoogleLogin } from '@/utils/platform';
import { FormError } from '.';

export function GoogleButton({ remember = true }: { remember?: boolean }) {
  const { pending, error, run } = useAction();
  if (!hasGoogleLogin()) return null;
  return (
    <div className="space-y-3">
      <Button
        block
        size="lg"
        loading={pending}
        onClick={() => void run(() => logInWithGoogle(remember))}
      >
        Continue with Google
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}

export function OrDivider() {
  if (!hasGoogleLogin()) return null;
  return (
    <div className="my-6 flex items-center gap-4 text-ink-3" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      or
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
