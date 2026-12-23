import { AnimatePresence, motion } from 'framer-motion';
import { Phone, PhoneOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar } from '@/components/profile/Avatar';
import { ReportSheet } from '@/components/safety/ReportSheet';
import { Button, IconButton } from '@/components/ui';
import { useKeepAwake } from '@/hooks/useKeepAwake';
import { useProfile } from '@/hooks/useProfile';
import type { CallInfo } from '@/services/calls';
import { endCall } from '@/services/matching';
import { useCall } from '@/stores/call';
import { useDeviceSettings } from '@/stores/deviceSettings';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';
import { buzz, chime, notify } from '@/utils/alerts';
import { spring } from '@/utils/motion';
import { CallScreen } from './CallScreen';
import { FoundScreen } from './FoundScreen';
import { SearchScreen } from './SearchScreen';

/** Everything about calls that sits on top of the pages. */
export function CallLayer() {
  const { phase, leave } = useCall();
  const incoming = useSocial((s) => s.incoming);
  const busy = phase !== 'idle';
  useKeepAwake(busy);

  // The page behind must not scroll, and closing the tab should end the call.
  useEffect(() => {
    if (!busy) return;
    document.documentElement.style.overflow = 'hidden';
    const onLeave = () => void leave();
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.documentElement.style.overflow = '';
      window.removeEventListener('pagehide', onLeave);
    };
  }, [busy, leave]);

  const screen =
    phase === 'searching' ? 'search' : phase === 'found' || phase === 'ringing' ? 'found' : 'call';
  return (
    <>
      <AnimatePresence>
        {busy && (
          <motion.div
            key="layer"
            role="dialog"
            aria-modal="true"
            aria-label="Video call"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 bg-bg"
          >
            {screen === 'search' && <SearchScreen />}
            {screen === 'found' && <FoundScreen />}
            {screen === 'call' && <CallScreen />}
          </motion.div>
        )}
      </AnimatePresence>
      {incoming && incoming.kind === 'friend' && <Incoming key={incoming.id} call={incoming} />}
      <Notice />
    </>
  );
}

function Incoming({ call }: { call: CallInfo }) {
  const me = useSession((s) => s.uid);
  const answer = useCall((s) => s.answer);
  const allowed = useDeviceSettings((s) => s.notifyCalls);
  const caller = useProfile(call.caller);
  const [gone, setGone] = useState(false);
  const name = caller?.displayName ?? 'A friend';

  useEffect(() => {
    if (!allowed) return;
    const ring = () => {
      chime([784, 988, 784]);
      buzz([200, 100, 200]);
    };
    ring();
    notify('Incoming call', 'A friend is calling you on Heylo.');
    const timer = setInterval(ring, 2500);
    const stop = setTimeout(() => setGone(true), 45_000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [allowed]);

  if (gone || !allowed) return null;
  return (
    <motion.div
      role="alertdialog"
      aria-label={`${name} is calling`}
      initial={{ y: -120 }}
      animate={{ y: 0 }}
      transition={spring.smooth}
      className="glass dense fixed inset-x-3 top-[calc(var(--safe-t)+0.75rem)] z-[60] mx-auto flex max-w-md items-center gap-3 rounded-[1.75rem] p-3"
    >
      <Avatar photo={caller?.photo ?? ''} name={name} size={48} />
      <div className="min-w-0 flex-1">
        <p className="text-headline truncate">{name}</p>
        <p className="text-note text-ink-2">Video call</p>
      </div>
      <IconButton
        icon={PhoneOff}
        label="Decline"
        className="bg-[#e11d48]! text-white!"
        onClick={() => {
          setGone(true);
          void endCall(call.id, me, 0);
        }}
      />
      <IconButton
        icon={Phone}
        label="Answer"
        className="bg-[#047857]! text-white!"
        onClick={() => {
          setGone(true);
          void answer(call);
        }}
      />
    </motion.div>
  );
}

/** Why a call ended, with a last chance to report the person. */
function Notice() {
  const { notice, last, phase, clearNotice } = useCall();
  const [reporting, setReporting] = useState(false);
  useEffect(() => {
    if (!notice || reporting) return;
    const timer = setTimeout(clearNotice, 7000);
    return () => clearTimeout(timer);
  }, [notice, reporting, clearNotice]);

  return (
    <>
      <AnimatePresence>
        {notice && (
          <motion.div
            role="status"
            initial={{ y: -80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -80, opacity: 0 }}
            transition={spring.smooth}
            className="glass dense fixed inset-x-3 top-[calc(var(--safe-t)+4rem)] z-[55] mx-auto flex w-fit max-w-md items-center gap-3 rounded-3xl py-2.5 pr-3 pl-5"
          >
            <span className="font-medium">{notice}</span>
            {last && phase === 'idle' && (
              <Button variant="plain" className="px-3!" onClick={() => setReporting(true)}>
                Report {last.name}
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {last && (
        <ReportSheet
          open={reporting}
          onClose={() => setReporting(false)}
          onDone={() => {
            setReporting(false);
            clearNotice();
          }}
          uid={last.uid}
          name={last.name}
          callId={last.callId}
          messages={last.messages}
        />
      )}
    </>
  );
}
