import { Compass, TriangleAlert } from 'lucide-react';
import { Button, StateView } from '@/components/ui';

export function NotFoundPage() {
  return (
    <StateView
      icon={Compass}
      title="This page doesn’t exist"
      action={<Button onClick={() => window.location.assign('/home')}>Go to Home</Button>}
    >
      The link may be old or mistyped.
    </StateView>
  );
}

/** Shown when a screen crashes, instead of a blank page. */
export function CrashPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <StateView
        icon={TriangleAlert}
        title="Something went wrong"
        action={<Button onClick={() => window.location.assign('/home')}>Reload Heylo</Button>}
      >
        This screen couldn’t be shown. Reloading usually fixes it.
      </StateView>
    </main>
  );
}
