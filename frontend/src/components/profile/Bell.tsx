import { Bell as BellIcon } from 'lucide-react';
import { Link } from 'react-router';
import { useSession } from '@/stores/session';
import { countNews, useSocial } from '@/stores/social';

/** Opens the notifications, and says how many are new. */
export function Bell() {
  const me = useSession((s) => s.uid);
  const count = useSocial((s) => countNews(s, me));
  return (
    <Link to="/notifications" aria-label={count > 0 ? `Notifications, ${count} new` : 'Notifications'} className="glass relative grid size-11 shrink-0 place-items-center rounded-full">
      <BellIcon size={20} aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-[#be123c] px-1 text-[0.6875rem] font-bold text-white">{count}</span>
      )}
    </Link>
  );
}
