import { motion } from 'framer-motion';
import { House, MessageCircle, UserRound, UsersRound } from 'lucide-react';
import { NavLink } from 'react-router';
import { LensSurface } from '@/components/glass/LensSurface';
import { cx } from '@/utils/cx';
import { tapFeedback } from '@/utils/haptics';
import { spring } from '@/utils/motion';

const items = [
  { to: '/home', label: 'Home', icon: House },
  { to: '/friends', label: 'Friends', icon: UsersRound },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

/** A bar at the bottom on phones, a rail on the left from tablet size up. */
export function FloatingNav() {
  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-b)+0.75rem)] z-40 flex justify-center px-4 md:inset-x-auto md:inset-y-0 md:left-[calc(var(--safe-l)+1.25rem)] md:items-center md:px-0"
    >
      <LensSurface className="pointer-events-auto w-full max-w-sm rounded-[2rem] md:w-auto">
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
