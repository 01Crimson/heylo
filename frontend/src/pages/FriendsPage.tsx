import { Check, MessageCircle, UserPlus, UsersRound, Video, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Form, FormError } from '@/components/forms';
import { PersonRow } from '@/components/profile/PersonRow';
import { ProfileCard } from '@/components/profile/ProfileCard';
import { Button, IconButton, ListGroup, SegmentedControl, Sheet, Skeleton, StateView, TextField } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useProfile } from '@/hooks/useProfile';
import { PageHeader } from '@/layouts/PageHeader';
import { UserError } from '@/services/errors';
import { isOnline } from '@/services/presence';
import { acceptFriend, block, findByUsername, getProfile, lastSeen, removeFriend, requestFriend } from '@/services/social';
import { useCall } from '@/stores/call';
import { useSession } from '@/stores/session';
import { requestsFor, useSocial } from '@/stores/social';
import type { Friendship } from '@/types/social';

type Tab = 'online' | 'all' | 'requests';

/** When each friend was last here, refreshed every minute. */
function useLastSeen(uids: string[]) {
  const [seen, setSeen] = useState<Record<string, number | null>>({});
  const key = uids.join();
  useEffect(() => {
    let current = true;
    const load = async () => {
      const list = key ? key.split(',') : [];
      const times = await Promise.all(list.map(lastSeen));
      if (current) setSeen(Object.fromEntries(list.map((uid, i) => [uid, times[i] ?? null])));
    };
    void load();
    const timer = setInterval(() => void load(), 60_000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [key]);
  return seen;
}

function useNameFilter(friends: Friendship[], query: string) {
  const [names, setNames] = useState<Record<string, string>>({});
  // A text key: the list itself is a new array on every render.
  const key = friends.map((f) => f.other).join();
  useEffect(() => {
    let current = true;
    const uids = key ? key.split(',') : [];
    void Promise.all(uids.map(getProfile)).then((profiles) => {
      if (!current) return;
      setNames(
        Object.fromEntries(
          uids.map((uid, i) => {
            const p = profiles[i];
            return [uid, p ? `${p.displayName} ${p.username}`.toLowerCase() : ''];
          }),
        ),
      );
    });
    return () => {
      current = false;
    };
  }, [key]);
  const wanted = query.trim().toLowerCase();
  return wanted ? friends.filter((f) => names[f.other]?.includes(wanted)) : friends;
}

export default function FriendsPage() {
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const callFriend = useCall((s) => s.callFriend);
  const { friendships, ready } = useSocial();
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Friendship | null>(null);
  const { error, run } = useAction();

  const friends = friendships.filter((f) => f.state === 'accepted');
  const received = requestsFor(friendships, me);
  const sent = friendships.filter((f) => f.state === 'pending' && f.from === me);
  const seen = useLastSeen(friends.map((f) => f.other));
  const named = useNameFilter(friends, query);
  const shown = tab === 'online' ? named.filter((f) => isOnline(seen[f.other])) : named;

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Friends" action={<IconButton icon={UserPlus} label="Add a friend" onClick={() => setAdding(true)} />} />
      <SegmentedControl
        label="Show"
        value={tab}
        options={[
          { value: 'online', label: 'Online' },
          { value: 'all', label: 'All' },
          { value: 'requests', label: received.length > 0 ? `Requests (${received.length})` : 'Requests' },
        ]}
        onChange={setTab}
      />
      <div className="mt-5 space-y-6">
        <FormError>{error}</FormError>
        {!ready ? (
          <Skeleton className="h-28 rounded-3xl!" />
        ) : tab === 'requests' ? (
          <>
            {received.length > 0 && (
              <ListGroup title="Waiting for you">
                {received.map((f) => (
                  <PersonRow key={f.id} uid={f.other}>
                    <IconButton icon={X} label="Decline" onClick={() => void run(() => removeFriend(f.id))} />
                    <IconButton icon={Check} label="Accept" className="cta" onClick={() => void run(() => acceptFriend(f.id))} />
                  </PersonRow>
                ))}
              </ListGroup>
            )}
            {sent.length > 0 && (
              <ListGroup title="Sent">
                {sent.map((f) => (
                  <PersonRow key={f.id} uid={f.other}>
                    <Button onClick={() => void run(() => removeFriend(f.id))}>Cancel</Button>
                  </PersonRow>
                ))}
              </ListGroup>
            )}
            {received.length + sent.length === 0 && (
              <StateView icon={UserPlus} title="No requests">
                Requests you send and receive show up here.
              </StateView>
            )}
          </>
        ) : (
          <>
            {friends.length > 4 && <TextField label="Search friends" value={query} onChange={(e) => setQuery(e.target.value)} />}
            {shown.length > 0 ? (
              <ListGroup>
                {shown.map((f) => (
                  <PersonRow key={f.id} uid={f.other} online={isOnline(seen[f.other])} onOpen={() => setOpen(f)}>
                    <IconButton icon={MessageCircle} label="Message" onClick={() => void navigate(`/messages/${f.other}`)} />
                    <IconButton icon={Video} label="Video call" onClick={() => void callFriend(f.other)} />
                  </PersonRow>
                ))}
              </ListGroup>
            ) : (
              <StateView
                icon={UsersRound}
                title={query ? 'No one by that name' : tab === 'online' && friends.length > 0 ? 'No friends online' : 'No friends yet'}
                action={friends.length === 0 && <Button onClick={() => setAdding(true)}>Add by username</Button>}
              >
                {friends.length === 0 ? 'Add people you enjoy talking to during a call, or by their username.' : 'Check again in a while.'}
              </StateView>
            )}
          </>
        )}
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a friend">
        <AddFriend onDone={() => { setAdding(false); setTab('requests'); }} />
      </Sheet>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title="Friend">
        {open && <FriendDetails friendship={open} onClose={() => setOpen(null)} />}
      </Sheet>
    </div>
  );
}

function AddFriend({ onDone }: { onDone: () => void }) {
  const me = useSession((s) => s.uid);
  const known = useSocial((s) => s.friendships);
  const [name, setName] = useState('');
  const { pending, error, run } = useAction();
  return (
    <Form
      onSubmit={() => void run(async () => {
        const found = await findByUsername(name);
        if (!found) throw new UserError('We couldn’t find that username.');
        if (found.uid === me) throw new UserError('That’s you!');
        const existing = known.find((f) => f.other === found.uid);
        if (existing?.state === 'accepted') throw new UserError('You’re already friends.');
        if (existing && existing.from !== me) await acceptFriend(existing.id);
        else if (!existing) await requestFriend(me, found.uid);
        onDone();
      })}
    >
      <TextField label="Username" autoCapitalize="none" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" size="lg" block loading={pending} disabled={!name.trim()}>
        Send request
      </Button>
    </Form>
  );
}

function FriendDetails({ friendship, onClose }: { friendship: Friendship; onClose: () => void }) {
  const me = useSession((s) => s.uid);
  const profile = useProfile(friendship.other);
  const { pending, error, run } = useAction();
  const act = (action: () => Promise<unknown>) => void run(async () => { await action(); onClose(); });
  return (
    <div className="space-y-4">
      {profile ? <ProfileCard profile={profile} /> : profile === null ? <p>This account was deleted.</p> : <Skeleton className="h-40 rounded-3xl!" />}
      <FormError>{error}</FormError>
      <Button block size="lg" variant="danger" loading={pending} onClick={() => act(() => removeFriend(friendship.id))}>
        Remove friend
      </Button>
      <Button block size="lg" variant="danger" loading={pending} onClick={() => act(() => block(me, friendship.other, profile?.displayName ?? 'Someone'))}>
        Block
      </Button>
    </div>
  );
}
