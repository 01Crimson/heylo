import { AnimatePresence, motion } from 'framer-motion';
import { useLocation, useOutlet } from 'react-router';
import { spring } from '@/utils/motion';
import { FloatingNav } from './FloatingNav';

export function AppLayout() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  return (
    <div className="min-h-dvh pt-[var(--safe-t)] pr-[var(--safe-r)] pl-[var(--safe-l)] md:pl-[calc(var(--safe-l)+6.5rem)]">
      <a
        href="#main"
        className="cta fixed top-3 left-3 z-50 -translate-y-20 rounded-full px-5 py-3 font-semibold focus:translate-y-0"
      >
        Skip to content
      </a>
      <FloatingNav />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={pathname}
          id="main"
          tabIndex={-1}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: spring.smooth }}
          exit={{ opacity: 0, transition: { duration: 0.09 } }}
          className="mx-auto w-full max-w-5xl px-5 pt-4 pb-[calc(var(--safe-b)+var(--nav-h)+2.25rem)] outline-none md:px-8 md:pt-8 md:pb-10"
        >
          {outlet}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}
