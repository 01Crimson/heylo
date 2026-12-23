import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { PersonRow } from '@/components/profile/PersonRow';
import { Button, ListGroup, StateView } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { acceptFriend, removeFriend } from '@/services/social';
import { clearAlerts } from '@/services/stories';
import { useSession } from '@/stores/session';
import { alertsSeenAt, isUnread, rememberAlerts, requestsFor, useSocial } from '@/stores/social';
import type { Alert } from '@/types/social';
import { timeAgo } from '@/utils/dates';

const words = { react: 'reacted to your post', comment: 'commented on your post', live: 'went live' };

export default function NotificationsPage() {
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const { friendships, conversations, alerts } = useSocial();
  const { pending, run } = useAction();
  const requests = requestsFor(friendships, me);
  const unread = conversations.filter((c) => isUnread(c, me));
  // What was new when this page opened stays marked until it is left.
  const [seen] = useState(alertsSeenAt);
  const newest = alerts[0]?.at ?? 0;
  useEffect(rememberAlerts, [newest]);

  const open = (a: Alert) =>
    void navigate(a.kind === 'live' ? `/live/${a.from}` : `/posts/${a.place}/${me}/${a.post}`);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Notifications" back="/feed" action={alerts.length > 0 && <Button variant="plain" loading={pending} onClick={() => void run(() => clearAlerts(me, alerts))}>Clear</Button>} />
      {requests.length + unread.length + alerts.length === 0 ? (
        <StateView icon={Bell} title="You’re all caught up">Friend requests, messages, reactions and comments show up here.</StateView>
      ) : (
        <div className="space-y-6">
          {requests.length > 0 && (
            <ListGroup title="Friend requests">
              {requests.map((f) => (
                <PersonRow key={f.id} uid={f.other} onOpen={() => void navigate(`/people/${f.other}`)}>
                  <Button onClick={() => void run(() => removeFriend(f.id))}>Decline</Button>
                  <Button variant="primary" onClick={() => void run(() => acceptFriend(f.id))}>Accept</Button>
                </PersonRow>
              ))}
            </ListGroup>
          )}
          {unread.length > 0 && (
            <ListGroup title="New messages">
              {unread.map((c) => (
                <PersonRow key={c.id} uid={c.other} detail={c.lastText} onOpen={() => void navigate(`/messages/${c.other}`)} />
              ))}
            </ListGroup>
          )}
          {alerts.length > 0 && (
            <ListGroup title="Activity">
              {alerts.map((a) => (
                <PersonRow key={a.id} uid={a.from} detail={`${words[a.kind]} · ${timeAgo(a.at)}`} onOpen={() => open(a)}>
                  {a.at > seen && <span role="img" aria-label="New" className="size-2.5 rounded-full bg-primary" />}
                </PersonRow>
              ))}
            </ListGroup>
          )}
        </div>
      )}
    </div>
  );
}
