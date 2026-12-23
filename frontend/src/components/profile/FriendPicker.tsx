import { Check } from 'lucide-react';
import { PersonRow } from './PersonRow';
import { ListGroup } from '@/components/ui';

/** Choose one or more friends. */
export function FriendPicker({ friends, chosen, onChange }: { friends: string[]; chosen: string[]; onChange: (uids: string[]) => void }) {
  return (
    <ListGroup>
      {friends.map((uid) => {
        const on = chosen.includes(uid);
        return (
          <label key={uid} className="relative block cursor-pointer has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-[var(--focus)]">
            <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? chosen.filter((c) => c !== uid) : [...chosen, uid])} />
            <PersonRow uid={uid}>
              <span className={`grid size-6 place-items-center rounded-full ${on ? 'cta' : 'border-2 border-ink-3/60'}`}>{on && <Check size={15} strokeWidth={3} aria-hidden="true" />}</span>
            </PersonRow>
          </label>
        );
      })}
    </ListGroup>
  );
}
