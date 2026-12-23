import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PersonRow } from '@/components/profile/PersonRow';
import { Button, ListGroup, StateView } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { acceptFriend, removeFriend } from '@/services/social';
import { useSession } from '@/stores/session';
import { isUnread, requestsFor, useSocial } from '@/stores/social';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const { friendships, conversations } = useSocial();
  const { run } = useAction();
  const requests = requestsFor(friendships, me);
  const unread = conversations.filter((c) => isUnread(c, me));
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Notifications" back="/home" />
      {requests.length + unread.length === 0 ? (
        <StateView icon={Bell} title="You’re all caught up">Friend requests and new messages show up here.</StateView>
      ) : (
        <div className="space-y-7">
          {requests.length > 0 && (
            <ListGroup title="Friend requests">
              {requests.map((f) => (
                <PersonRow key={f.id} uid={f.other}>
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
        </div>
      )}
    </div>
  );
}
