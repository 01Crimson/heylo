import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { CallLayer } from '@/components/call/CallLayer';
import { useCall } from '@/stores/call';
import { useDeviceSettings } from '@/stores/deviceSettings';
import { useSession } from '@/stores/session';
import { requestsFor, useSocial, watchSocial } from '@/stores/social';
import { buzz, chime, notify } from '@/utils/alerts';
import { spring } from '@/utils/motion';
import { FloatingNav } from './FloatingNav';

function useSocialLife() {
  const uid = useSession((s) => s.uid);
  const privacy = useSession((s) => s.account?.privacy);
  const key = JSON.stringify(privacy);
  useEffect(() => {
    if (!uid || !key) return;
    return watchSocial(uid, JSON.parse(key));
  }, [uid, key]);
  // Logging out or being suspended must also end a call.
  useEffect(() => () => void useCall.getState().leave(), [uid]);
}

/** Sounds and notifications for things that arrive while Heylo is open. */
function useAlerts(pathname: string) {
  const me = useSession((s) => s.uid);
  const { ready, conversations, friendships } = useSocial();
  const known = useRef<{ messages: number; requests: number } | null>(null);
  useEffect(() => {
    if (!ready) return;
    const incoming = conversations.filter(
      (c) => c.lastFrom !== me && !c.muted[me] && !(pathname === `/messages/${c.other}` && document.visibilityState === 'visible'),
    );
    const messages = Math.max(0, ...incoming.map((c) => c.lastAt));
    const requests = requestsFor(friendships, me).length;
    const before = known.current;
    known.current = { messages, requests };
    if (!before) return;
    const { notifyMessages, notifyRequests } = useDeviceSettings.getState();
    if (messages > before.messages && Date.now() - messages < 60_000 && notifyMessages) {
      chime();
      buzz();
      notify('New message', 'You have a new message on Heylo.');
    } else if (requests > before.requests && notifyRequests) {
      chime([523, 784]);
      buzz();
      notify('Friend request', 'Someone wants to be your friend on Heylo.');
    }
  }, [ready, conversations, friendships, me, pathname]);
}

export function AppLayout() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const inCall = useCall((s) => s.phase !== 'idle');
  useSocialLife();
  useAlerts(pathname);
  return (
    <>
      <div
        // Not drawn during a call, which leaves more power for the video.
        hidden={inCall}
        className="min-h-dvh pt-[var(--safe-t)] pr-[var(--safe-r)] pl-[var(--safe-l)] md:pl-[calc(var(--safe-l)+6.5rem)]"
      >
        <a href="#main" className="cta fixed top-3 left-3 z-50 -translate-y-20 rounded-full px-5 py-3 font-semibold focus:translate-y-0">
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
      <CallLayer />
    </>
  );
}
