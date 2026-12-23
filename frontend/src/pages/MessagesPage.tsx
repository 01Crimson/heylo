import { MessageCircle } from 'lucide-react';
import { StateView } from '@/components/ui';
import { PageHeader } from '@/layouts/PageHeader';

export default function MessagesPage() {
  return (
    <>
      <PageHeader title="Messages" />
      <StateView icon={MessageCircle} title="Messages aren’t built yet">
        Phase 8 adds private chats between people who are friends.
      </StateView>
    </>
  );
}
