import { Settings, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button, StateView } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';

export default function ProfilePage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="Profile" />
      <StateView
        icon={UserRound}
        title="Profiles aren’t built yet"
        action={
          <Button icon={Settings} onClick={() => void navigate('/settings')}>
            Open settings
          </Button>
        }
      >
        Accounts come in Phase 2 and profiles in Phase 3. Appearance settings already work.
      </StateView>
    </>
  );
}
