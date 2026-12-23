import { BellOff, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PersonRow } from '@/components/profile/PersonRow';
import { Button, ListGroup, Skeleton, StateView } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';
import { useSession } from '@/stores/session';
import { isUnread, useSocial } from '@/stores/social';
import { shortTime } from '@/utils/dates';

export default function MessagesPage() {
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const { conversations, ready } = useSocial();
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Messages" />
      {!ready ? (
        <Skeleton className="h-28 rounded-3xl!" />
      ) : conversations.length === 0 ? (
        <StateView icon={MessageCircle} title="No messages yet" action={<Button onClick={() => void navigate('/friends')}>See friends</Button>}>
          Private chats with your friends show up here.
        </StateView>
      ) : (
        <ListGroup>
          {conversations.map((c) => {
            const unread = isUnread(c, me);
            return (
              <PersonRow
                key={c.id}
                uid={c.other}
                onOpen={() => void navigate(`/messages/${c.other}`)}
                detail={
                  <span className={unread ? 'font-semibold text-ink' : ''}>
                    {c.lastFrom === me && 'You: '}
                    {c.lastText}
                  </span>
                }
              >
                <span className="flex shrink-0 flex-col items-end gap-1.5 text-[0.75rem] text-ink-3">
                  {shortTime(c.lastAt)}
                  {unread ? <span role="img" aria-label="Unread" className="size-2.5 rounded-full bg-primary" /> : c.muted[me] && <BellOff size={13} aria-label="Muted" />}
                </span>
              </PersonRow>
            );
          })}
        </ListGroup>
      )}
    </div>
  );
}
