import { Button } from '@/components/ui';
import { AuthLayout } from '@/layouts/AuthLayout';
import { logOut } from '@/services/auth';
import { useSession } from '@/stores/session';

export default function SuspendedPage() {
  const ban = useSession((s) => s.ban);
  const until = ban?.until.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });
  return (
    <AuthLayout
      title={ban?.permanent ? 'Your account is banned' : 'Your account is suspended'}
      intro={ban?.permanent ? 'This has no end date.' : `You can use Heylo again on ${until}.`}
    >
      <div className="space-y-5">
        <div className="glass rounded-3xl p-5">
          <h2 className="text-headline">Reason</h2>
          <p className="mt-1 text-ink-2">{ban?.reason}</p>
        </div>
        <Button size="lg" block onClick={() => void logOut()}>
          Log out
        </Button>
      </div>
    </AuthLayout>
  );
}
