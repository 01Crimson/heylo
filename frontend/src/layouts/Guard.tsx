import { WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button, StateView } from '@/components/ui';
import { useSession, type SessionStatus } from '@/stores/session';

const homes: Record<Exclude<SessionStatus, 'loading' | 'offline'>, string> = {
  signedOut: '/login',
  unverified: '/verify',
  needsProfile: '/setup',
  suspended: '/suspended',
  member: '/home',
};

/** Shows its pages only to people in the right state, and sends everyone else where they belong. */
export function Guard({ allow }: { allow: SessionStatus }) {
  const { status, start } = useSession();
  useEffect(start, [start]);

  if (status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center" role="status" aria-label="Loading">
        <BrandMark size={72} animated />
      </div>
    );
  }
  if (status === 'offline') {
    return (
      <main className="grid min-h-dvh place-items-center px-6">
        <StateView
          icon={WifiOff}
          title="We can’t reach Heylo"
          action={<Button onClick={() => window.location.reload()}>Try again</Button>}
        >
          Check your internet connection.
        </StateView>
      </main>
    );
  }
  return status === allow ? <Outlet /> : <Navigate to={homes[status]} replace />;
}
