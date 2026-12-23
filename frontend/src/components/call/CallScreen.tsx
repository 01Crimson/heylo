import { AnimatePresence, motion, useMotionValue } from 'framer-motion';
import {
  Ban, CameraOff, Ellipsis, Flag, MessageCircle, Mic, MicOff, PhoneOff, SignalHigh, SignalLow,
  SignalMedium, SkipForward, SwitchCamera, UserCheck, UserPlus, Video as VideoIcon, VideoOff,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/profile/Avatar';
import { ReportSheet } from '@/components/safety/ReportSheet';
import { Button, Sheet, Spinner } from '@/components/ui';
import { countryFlag } from '@/data/options';
import { useAction } from '@/hooks/useAction';
import { clock, useNow } from '@/hooks/useNow';
import { acceptFriend, block, requestFriend } from '@/services/social';
import { useCall } from '@/stores/call';
import { useDeviceSettings } from '@/stores/deviceSettings';
import { useMedia } from '@/stores/media';
import { useSession } from '@/stores/session';
import { useSocial } from '@/stores/social';
import { cx } from '@/utils/cx';
import { spring } from '@/utils/motion';
import { ChatPanel } from './ChatPanel';
import { Video } from './Video';

const qualityLooks = {
  good: { icon: SignalHigh, label: 'Good connection' },
  fair: { icon: SignalMedium, label: 'Fair connection' },
  poor: { icon: SignalLow, label: 'Weak connection' },
  unknown: { icon: SignalMedium, label: 'Checking connection' },
};

function Control({ icon: Icon, label, onClick, tone = 'plain', badge, pressed }: {
  icon: LucideIcon; label: string; onClick: () => void; tone?: 'plain' | 'off' | 'end' | 'next';
  badge?: number; pressed?: boolean;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      whileTap={{ scale: 0.9 }}
      transition={spring.snappy}
      onClick={onClick}
      className={cx(
        'relative grid size-12 shrink-0 place-items-center rounded-full text-white',
        { plain: 'bg-white/15', off: 'bg-white text-[#12152A]!', end: 'bg-[#e11d48]', next: 'cta' }[tone],
      )}
    >
      <Icon size={21} aria-hidden="true" />
      {Boolean(badge) && (
        <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-[#be123c] px-1 text-[0.6875rem] font-bold">
          {badge}
        </span>
      )}
    </motion.button>
  );
}

export function CallScreen() {
  const call = useCall();
  const media = useMedia();
  const me = useSession((s) => s.uid);
  const mine = useSession((s) => s.profile?.interests ?? []);
  const { mirror, blurStrangers } = useDeviceSettings();
  const friendship = useSocial((s) => s.friendships.find((f) => f.other === call.otherUid));
  const now = useNow();
  const [swapped, setSwapped] = useState(false);
  const [menu, setMenu] = useState<'more' | 'report' | null>(null);
  const friend = useAction();
  const { other, kind, otherUid } = call;
  const name = other?.displayName ?? 'Someone';
  const stranger = kind === 'stranger';
  const hidden = stranger && blurStrangers && !call.revealed;
  const shared = (other?.interests ?? []).filter((item) => mine.includes(item)).slice(0, 3);
  const quality = qualityLooks[call.quality];

  const mirrored = mirror && media.facing === 'user';
  const localVideo = media.camera ? (
    <Video stream={media.stream} muted mirrored={mirrored} label="Your camera" />
  ) : (
    <div className="grid size-full place-items-center bg-[#0c1426] text-white">
      <CameraOff size={24} aria-label="Your camera is off" />
    </div>
  );
  const remoteVideo =
    call.remote && call.remoteCamera ? (
      <Video
        stream={call.remote}
        label={`${name}’s camera`}
        className={cx('transition-[filter] duration-500', hidden && 'scale-110 blur-3xl')}
      />
    ) : (
      <div className="grid size-full place-items-center bg-[#060d1c]">
        {/* The sound keeps playing while their camera is off. */}
        {call.remote && <Video stream={call.remote} label={`${name}’s sound`} className="absolute opacity-0" />}
        <Avatar photo={other?.photo ?? ''} name={name} size={128} />
      </div>
    );

  const addFriend = () =>
    friend.run(async () => {
      if (!friendship) await requestFriend(me, otherUid);
      else if (friendship.state === 'pending' && friendship.from !== me) await acceptFriend(friendship.id);
    });
  const friendLabel = !friendship
    ? 'Add friend'
    : friendship.state === 'accepted'
      ? 'Friends'
      : friendship.from === me
        ? 'Request sent'
        : 'Accept request';
  const canAdd = !friendship || (friendship.state === 'pending' && friendship.from !== me);
  const moveOn = () => (stranger ? call.next() : call.leave());

  return (
    <div className="over-video absolute inset-0 overflow-clip bg-[#000207] text-white">
      <div className="absolute inset-0">{swapped ? localVideo : remoteVideo}</div>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/60 to-transparent" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 to-transparent" />

      {hidden && call.remote && (
        <div className="absolute inset-0 z-10 grid place-items-center">
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <p className="text-headline">{name}’s video is blurred</p>
            <Button variant="primary" size="lg" onClick={call.reveal}>
              Show video
            </Button>
          </div>
        </div>
      )}
      {call.phase !== 'talking' && (
        <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-black/45">
          <span className="flex items-center gap-3 text-[1.0625rem] font-semibold">
            <Spinner /> {call.phase === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
          </span>
        </div>
      )}

      <header className="absolute inset-x-0 top-0 z-10 flex items-start gap-3 px-4 pt-[calc(var(--safe-t)+0.75rem)] pr-[calc(var(--safe-r)+1rem)] pl-[calc(var(--safe-l)+1rem)]">
        <div className="min-w-0 flex-1 [text-shadow:0_1px_4px_rgba(0,0,0,.7)]">
          <h1 className="truncate text-[1.25rem] font-bold">
            {name}
            {other && `, ${other.age}`} {other?.country && countryFlag(other.country)}
          </h1>
          <p className="flex items-center gap-2 text-[0.875rem]">
            <quality.icon size={16} aria-label={quality.label} />
            <span className="tabular-nums">{call.connectedAt ? clock(now - call.connectedAt) : '0:00'}</span>
            {!call.remoteMicrophone && <MicOff size={15} aria-label={`${name} is muted`} />}
          </p>
          {shared.length > 0 && <p className="truncate text-[0.875rem]">You both like {shared.join(', ')}</p>}
          {friend.error && <p role="alert" className="text-[0.875rem]">{friend.error}</p>}
        </div>
        <Button
          icon={canAdd ? UserPlus : UserCheck}
          className="text-white!"
          loading={friend.pending}
          disabled={!canAdd}
          onClick={() => void addFriend()}
        >
          {friendLabel}
        </Button>
      </header>

      <SmallVideo onTap={() => setSwapped(!swapped)}>{swapped ? remoteVideo : localVideo}</SmallVideo>

      <AnimatePresence>
        {call.chatOpen ? (
          <ChatPanel key="chat" />
        ) : (
          <motion.div
            key="controls"
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            className="absolute inset-x-0 bottom-[calc(var(--safe-b)+1rem)] z-20 flex justify-center px-2"
          >
            <div role="toolbar" aria-label="Call controls" className="glass flex max-w-full items-center gap-1.5 rounded-full p-2 sm:gap-2.5">
              <Control
                icon={media.microphone ? Mic : MicOff}
                label={media.microphone ? 'Mute microphone' : 'Unmute microphone'}
                tone={media.microphone ? 'plain' : 'off'}
                onClick={() => media.setMicrophone(!media.microphone)}
              />
              <Control
                icon={media.camera ? VideoIcon : VideoOff}
                label={media.camera ? 'Turn camera off' : 'Turn camera on'}
                tone={media.camera ? 'plain' : 'off'}
                onClick={() => void media.setCamera(!media.camera)}
              />
              <Control icon={MessageCircle} label="Open chat" badge={call.unread} onClick={() => call.openChat(true)} />
              <Control icon={Ellipsis} label="More" onClick={() => setMenu('more')} />
              {stranger && <Control icon={SkipForward} label="Next person" tone="next" onClick={() => void call.next()} />}
              <Control icon={PhoneOff} label="End call" tone="end" onClick={() => void call.leave()} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={menu === 'more'} onClose={() => setMenu(null)} title={name}>
        <div className="flex flex-col gap-3">
          <Button size="lg" icon={SwitchCamera} disabled={!media.camera} onClick={() => { setMenu(null); void media.flip(); }}>
            Flip camera
          </Button>
          <Button size="lg" variant="danger" icon={Flag} onClick={() => setMenu('report')}>
            Report
          </Button>
          <Button
            size="lg"
            variant="danger"
            icon={Ban}
            onClick={() => void friend.run(async () => {
              await block(me, otherUid, name);
              setMenu(null);
              await moveOn();
            })}
          >
            Block and leave
          </Button>
        </div>
      </Sheet>
      <ReportSheet
        open={menu === 'report'}
        onClose={() => setMenu(null)}
        uid={otherUid}
        name={name}
        callId={call.callId}
        messages={call.chat.map((line) => `${line.mine ? 'Me' : 'Them'}: ${line.text}`)}
        onDone={() => {
          setMenu(null);
          void moveOn();
        }}
      />
    </div>
  );
}

/** Drag it anywhere; it settles in the nearest corner. Tap it to swap the two videos. */
function SmallVideo({ children, onTap }: { children: React.ReactNode; onTap: () => void }) {
  const area = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLButtonElement>(null);
  const dragged = useRef(false);
  const [corner, setCorner] = useState({ right: true, bottom: false });
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  useEffect(() => {
    x.set(0);
    y.set(0);
  }, [corner, x, y]);

  const settle = () => {
    const outer = area.current?.getBoundingClientRect();
    const inner = box.current?.getBoundingClientRect();
    if (!outer || !inner) return;
    setCorner({
      right: inner.left + inner.width / 2 > outer.left + outer.width / 2,
      bottom: inner.top + inner.height / 2 > outer.top + outer.height / 2,
    });
    x.set(0);
    y.set(0);
  };

  return (
    <div
      ref={area}
      className={cx(
        'pointer-events-none absolute inset-x-4 top-[calc(var(--safe-t)+6.5rem)] bottom-[calc(var(--safe-b)+6.5rem)] z-10 flex',
        corner.right ? 'justify-end' : 'justify-start',
        corner.bottom ? 'items-end' : 'items-start',
      )}
    >
      <motion.button
        ref={box}
        type="button"
        layout
        aria-label="Swap videos"
        drag
        dragConstraints={area}
        dragElastic={0.1}
        dragMomentum={false}
        style={{ x, y }}
        transition={spring.smooth}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={settle}
        onClick={() => {
          if (!dragged.current) onTap();
          dragged.current = false;
        }}
        className="pointer-events-auto relative aspect-[3/4] w-28 touch-none overflow-clip rounded-2xl bg-[#0c1426] shadow-[0_10px_30px_rgba(0,0,0,.5)] sideways:w-20 md:w-44"
      >
        {children}
      </motion.button>
    </div>
  );
}
