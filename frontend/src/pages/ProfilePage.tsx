import { Check, Plus, Settings, Share2, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Composer } from '@/components/posts/Composer';
import { ProfileView } from '@/components/profile/ProfileView';
import { PersonRow } from '@/components/profile/PersonRow';
import { Button, IconButton, ListGroup, Sheet, StateView } from '@/components/ui';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { uid, profile } = useSession();
  const friends = useSocial((s) => s.friendships).filter((f) => f.state === 'accepted');
  const [listing, setListing] = useState(false);
  const [writing, setWriting] = useState(false);
  const [round, setRound] = useState(0);
  const [copied, setCopied] = useState(false);
  if (!profile) return null;

  const share = async () => {
    const text = `Add me on Heylo: @${profile.username}`;
    // Closing the share window is not an error.
    if (navigator.share) return void navigator.share({ text, url: window.location.origin }).catch(() => {});
    await navigator.clipboard?.writeText(`${text} ${window.location.origin}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-xl">
      <header className="mb-3 flex min-h-11 items-center gap-2">
        <h1 className="min-w-0 flex-1 truncate text-[1.5rem] font-bold tracking-[-0.02em]">{profile.username}</h1>
        <IconButton icon={Plus} label="New post" onClick={() => setWriting(true)} />
        <IconButton icon={Settings} label="Settings" onClick={() => void navigate('/settings')} />
      </header>
      <ProfileView
        uid={uid}
        profile={profile}
        friendly
        friendCount={friends.length}
        onFriends={() => setListing(true)}
        round={round}
        empty="Share a photo or a thought. It shows up here and in the feed."
        actions={
          <>
            <Button onClick={() => void navigate('/profile/edit')}>Edit profile</Button>
            <Button icon={copied ? Check : Share2} onClick={() => void share()}>{copied ? 'Copied' : 'Share profile'}</Button>
          </>
        }
      />
      <Sheet open={listing} onClose={() => setListing(false)} title="Friends">
        {friends.length === 0 ? (
          <StateView icon={UsersRound} title="No friends yet" action={<Button onClick={() => void navigate('/search')}>Find people</Button>}>Search for someone you know.</StateView>
        ) : (
          <ListGroup>
            {friends.map((f) => <PersonRow key={f.id} uid={f.other} onOpen={() => void navigate(`/people/${f.other}`)} />)}
          </ListGroup>
        )}
        <p className="text-note mt-3 text-ink-3">Only you can see this list.</p>
      </Sheet>
      <Composer open={writing} onClose={() => setWriting(false)} onPosted={() => { setWriting(false); setRound(round + 1); }} />
    </div>
  );
}
