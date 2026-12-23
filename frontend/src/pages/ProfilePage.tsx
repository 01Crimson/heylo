import { PencilLine, Settings } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ProfileCard } from '@/components/profile/ProfileCard';
import { Button, IconButton } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';
import { useSession } from '@/stores/session';

export default function ProfilePage() {
  const navigate = useNavigate();
  const profile = useSession((s) => s.profile);
  if (!profile) return null;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Profile"
        action={
          <IconButton icon={Settings} label="Settings" onClick={() => void navigate('/settings')} />
        }
      />
      <ProfileCard
        profile={profile}
        action={
          <Button icon={PencilLine} onClick={() => void navigate('/profile/edit')}>
            Edit profile
          </Button>
        }
      />
    </div>
  );
}
