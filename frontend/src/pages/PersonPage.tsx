import { ChevronLeft, MessageCircle, UserCheck, UserPlus, UserRoundX } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '@/components/forms';
import { ProfileView } from '@/components/profile/ProfileView';
import { Button, IconButton, Skeleton, StateView } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { useProfile } from '@/hooks/useProfile';
import { acceptFriend, requestFriend } from '@/services/social';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';

/** Someone else's profile. */
export default function PersonPage() {
  const { uid = '' } = useParams();
  const navigate = useNavigate();
  const me = useSession((s) => s.uid);
  const profile = useProfile(uid);
  const friendship = useSocial((s) => s.friendships.find((f) => f.other === uid));
  const { pending, error, run } = useAction();
  if (uid === me) return <Navigate to="/profile" replace />;

  const friends = friendship?.state === 'accepted';
  const waiting = friendship?.state === 'pending' && friendship.from === me;
  return (
    <div className="mx-auto max-w-xl">
      <header className="mb-5 flex min-h-11 items-center gap-3">
        <IconButton icon={ChevronLeft} label="Back" onClick={() => void (window.history.length > 1 ? navigate(-1) : navigate('/feed'))} />
        <h1 className="min-w-0 flex-1 truncate text-[1.375rem] font-bold tracking-[-0.02em]">{profile?.username ?? ''}</h1>
      </header>
      {profile === undefined && <Skeleton className="h-40 rounded-3xl!" />}
      {profile === null && <StateView icon={UserRoundX} title="This profile isn’t available">The account may have been deleted.</StateView>}
      {profile && (
        <>
          <FormError>{error}</FormError>
          <ProfileView
            key={uid}
            uid={uid}
            profile={profile}
            friendly={friends}
            empty={friends ? 'Nothing here yet.' : `Nothing public here. Friends of ${profile.displayName} may see more.`}
            actions={
              friends ? (
                <>
                  <Button icon={UserCheck} onClick={() => void navigate('/friends')}>Friends</Button>
                  <Button variant="primary" icon={MessageCircle} onClick={() => void navigate(`/messages/${uid}`)}>Message</Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  icon={UserPlus}
                  loading={pending}
                  disabled={waiting}
                  onClick={() => void run(() => (friendship ? acceptFriend(friendship.id) : requestFriend(me, uid)))}
                >
                  {waiting ? 'Request sent' : friendship ? 'Accept request' : 'Add friend'}
                </Button>
              )
            }
          />
        </>
      )}
    </div>
  );
}
