import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useOutlet } from 'react-router';
import { CallLayer } from '@/components/call/CallLayer';
import { useCall } from '@/stores/call';
import { useDeviceSettings } from '@/stores/deviceSettings';
import { useSession } from '@/stores/session';
import { requestsFor, useSocial, watchSocial } from '@/stores/social';
import { buzz, chime, notify } from '@/utils/alerts';
import { enablePush, onPushTap } from '@/services/push';
import { updateDirectory } from '@/services/social';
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
  // Search finds people by an entry of their own, which follows their name.
  const profile = useSession((s) => s.profile);
  const findable = useSession((s) => s.account?.privacy.search);
  useEffect(() => {
    if (uid && profile && findable !== undefined) void updateDirectory(uid, profile, findable).catch(() => {});
  }, [uid, profile, findable]);
  // The phone app only: this device gets notifications, and tapping one opens its page.
  const navigate = useNavigate();
  useEffect(() => {
    if (uid) void enablePush(uid, true).catch(() => {});
  }, [uid]);
  useEffect(() => {
    const stop = onPushTap((path) => void navigate(path));
    return () => void stop.then((f) => f()).catch(() => {});
  }, [navigate]);
  // Logging out or being suspended must also end a call.
  useEffect(() => () => void useCall.getState().leave(), [uid]);
}

/** Sounds and notifications for things that arrive while Heylo is open. */
function useAlerts(pathname: string) {
  const me = useSession((s) => s.uid);
  const { ready, conversations, friendships, alerts, snaps } = useSocial();
  const known = useRef<{ messages: number; requests: number; activity: number } | null>(null);
  useEffect(() => {
    if (!ready) return;
    const incoming = conversations.filter(
      (c) => c.lastFrom !== me && !c.muted[me] && !(pathname === `/messages/${c.other}` && document.visibilityState === 'visible'),
    );
    const messages = Math.max(0, ...incoming.map((c) => c.lastAt));
    const requests = requestsFor(friendships, me).length;
    const activity = Math.max(0, ...alerts.map((a) => a.at), ...snaps.map((s) => s.at));
    const before = known.current;
    known.current = { messages, requests, activity };
    if (!before) return;
    const { notifyMessages, notifyRequests, notifyActivity } = useDeviceSettings.getState();
    if (messages > before.messages && Date.now() - messages < 60_000 && notifyMessages) {
      chime();
      buzz();
      notify('New message', 'You have a new message on Heylo.');
    } else if (requests > before.requests && notifyRequests) {
      chime([523, 784]);
      buzz();
      notify('Friend request', 'Someone wants to be your friend on Heylo.');
    } else if (activity > before.activity && Date.now() - activity < 60_000 && notifyActivity) {
      chime([587, 740]);
      buzz(40);
      notify('Heylo', 'Something new from your friends.');
    }
  }, [ready, conversations, friendships, alerts, snaps, me, pathname]);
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
            className="mx-auto w-full max-w-5xl px-4 pt-3 pb-[calc(var(--safe-b)+var(--nav-h)+2.25rem)] outline-none md:px-8 md:pt-8 md:pb-10"
          >
            {outlet}
          </motion.main>
        </AnimatePresence>
      </div>
      <CallLayer />
    </>
  );
}
