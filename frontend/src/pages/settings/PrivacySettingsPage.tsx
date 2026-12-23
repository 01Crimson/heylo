import { FormError } from '@/components/forms';
import { Button, LinkRow, ListGroup, SwitchRow } from '@/components/ui';
import { useAction } from '@/hooks/useAction';
import { PageHeader } from '@/layouts/PageHeader';
import { savePrivacy } from '@/services/profile';
import { unblock } from '@/services/social';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';
import type { Privacy } from '@/types/user';

export default function PrivacySettingsPage() {
  const { uid, account } = useSession();
  const blocked = useSocial((s) => s.blocked);
  const { error, run } = useAction();
  if (!account) return null;
  const { privacy } = account;
  const change = (next: Partial<Privacy>) => void run(() => savePrivacy(uid, { ...privacy, ...next }));
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Privacy" back="/settings" />
      <div className="space-y-8">
        <FormError>{error}</FormError>
        <ListGroup>
          <SwitchRow label="Show when I’m online" detail="Only friends can see this" checked={privacy.online} onChange={(online) => change({ online })} />
          <SwitchRow label="People can find me in search" detail="By name or username" checked={privacy.search} onChange={(search) => change({ search })} />
          <SwitchRow label="Allow friend requests" checked={privacy.requests} onChange={(requests) => change({ requests })} />
          <SwitchRow label="Allow calls from friends" checked={privacy.calls} onChange={(calls) => change({ calls })} />
          <SwitchRow label="Read receipts" detail="If off, you won’t see theirs either" checked={privacy.receipts} onChange={(receipts) => change({ receipts })} />
        </ListGroup>
        <ListGroup title="Profile">
          <LinkRow to="/profile/edit" label="Choose what my profile shows" detail="Country, gender and interests" />
        </ListGroup>
        <section>
          <h2 className="mb-2 px-4 text-[0.9375rem] font-semibold text-ink-2">Blocked people</h2>
          {blocked.length === 0 ? (
            <p className="px-4 text-ink-3">You haven’t blocked anyone.</p>
          ) : (
            <ListGroup>
              {blocked.map((person) => (
                <div key={person.uid} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="truncate font-medium">{person.name}</span>
                  <Button onClick={() => void run(() => unblock(uid, person.uid))}>Unblock</Button>
                </div>
              ))}
            </ListGroup>
          )}
        </section>
      </div>
    </div>
  );
}
