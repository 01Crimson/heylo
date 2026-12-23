import { useEffect, useState } from 'react';
import { Form, FormError } from '@/components/forms';
import { Button } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { AuthLayout } from '@/layouts/AuthLayout';
import { logOut } from '@/services/auth';
import { appeal, getAppeal } from '@/services/safety';
import { useSession } from '@/stores/session';

export default function SuspendedPage() {
  const { uid, ban } = useSession();
  const [sent, setSent] = useState<{ state: string; answer: string } | null>();
  const [text, setText] = useState('');
  const { pending, error, run } = useAction();
  useEffect(() => void getAppeal(uid).then(setSent).catch(() => setSent(null)), [uid]);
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
        {sent && (
          <div className="glass rounded-3xl p-5" role="status">
            <h2 className="text-headline">Your appeal</h2>
            <p className="mt-1 text-ink-2">{sent.answer || 'We got it. A moderator will read it.'}</p>
          </div>
        )}
        {sent === null && (
          <Form onSubmit={() => void run(async () => { await appeal(uid, text); setSent({ state: 'open', answer: '' }); })}>
            <label htmlFor="appeal" className="text-headline block">Think this is a mistake?</label>
            <textarea id="appeal" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className="w-full resize-none rounded-2xl border border-line bg-fill px-4 py-3 text-base" />
            <FormError>{error}</FormError>
            <Button type="submit" size="lg" block loading={pending} disabled={text.trim().length < 10}>Send appeal</Button>
          </Form>
        )}
        <Button variant="plain" block onClick={() => void logOut()}>Log out</Button>
      </div>
    </AuthLayout>
  );
}
