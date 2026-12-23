import { motion } from 'framer-motion';
import { House, MessageCircle, Newspaper, UserRound, UsersRound } from 'lucide-react';
import { NavLink } from 'react-router';
import { LensSurface } from '@/components/glass/LensSurface';
import { useSession } from '@/stores/session';
import { isUnread, requestsFor, useSocial } from '@/stores/social';
import { cx } from '@/utils/cx';
import { tapFeedback } from '@/utils/haptics';
import { spring } from '@/utils/motion';

const items = [
  { to: '/home', label: 'Home', icon: House },
  { to: '/feed', label: 'Feed', icon: Newspaper },
  { to: '/friends', label: 'Friends', icon: UsersRound },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

/** A bar at the bottom on phones, a rail on the left from tablet size up. */
export function FloatingNav() {
  const me = useSession((s) => s.uid);
  const { friendships, conversations } = useSocial();
  const badges: Record<string, number> = {
    '/friends': requestsFor(friendships, me).length,
    '/messages': conversations.filter((c) => isUnread(c, me)).length,
  };
  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-b)+0.75rem)] z-40 flex justify-center px-4 md:inset-x-auto md:inset-y-0 md:left-[calc(var(--safe-l)+1.25rem)] md:items-center md:px-0"
    >
      <LensSurface className="bar pointer-events-auto w-full max-w-md rounded-[2rem] md:w-auto">
        <ul className="flex h-[var(--nav-h)] items-stretch p-1 md:h-auto md:flex-col">
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                onClick={tapFeedback}
                className="relative flex h-full flex-col items-center justify-center gap-0.5 rounded-[1.75rem] md:size-[4.25rem]"
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        transition={spring.snappy}
                        className="absolute inset-0 rounded-[1.75rem] bg-ink/10"
                      />
                    )}
                    <motion.span
                      animate={{ scale: isActive ? 1.06 : 1 }}
                      transition={spring.snappy}
                      className={cx('relative', isActive ? 'text-ink' : 'text-ink-2')}
                    >
                      {Boolean(badges[to]) && (
                        <span className="absolute -top-1 left-3.5 grid min-w-4.5 place-items-center rounded-full bg-[#be123c] px-1 text-[0.6875rem] font-bold text-white">
                          {badges[to]}
                          <span className="sr-only"> new</span>
                        </span>
                      )}
                      <Icon size={22} strokeWidth={isActive ? 2.4 : 1.9} aria-hidden="true" />
                    </motion.span>
                    <span
                      className={cx(
                        'relative text-[0.6875rem] font-semibold',
                        isActive ? 'text-ink' : 'text-ink-2',
                      )}
                    >
                      {label}
                    </span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </LensSurface>
    </nav>
  );
}
