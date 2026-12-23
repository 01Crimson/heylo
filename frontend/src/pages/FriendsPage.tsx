import { UsersRound } from 'lucide-react';
import { StateView } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';

export default function FriendsPage() {
  return (
    <>
      <PageHeader title="Friends" />
      <StateView icon={UsersRound} title="Friends aren’t built yet">
        Phase 8 adds friend requests, your friends list and direct calls.
      </StateView>
    </>
  );
}
