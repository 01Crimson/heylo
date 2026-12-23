import { motion } from 'framer-motion';
import { SlidersHorizontal, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button, Chip } from '@/components/ui';
import { clock, useNow } from '@/hooks/useNow';
import { describe } from '@/matching/describe';
import { useCall } from '@/stores/call';
import { useMedia } from '@/stores/media';
import { Video } from './Video';

const messages = [
  'Finding your vibe…',
  'Looking for someone with similar interests…',
  'Connecting you with someone new…',
];

export function SearchScreen() {
  const navigate = useNavigate();
  const { searchStartedAt, prefs, leave } = useCall();
  const { stream, camera } = useMedia();
  const waited = useNow() - searchStartedAt;
  const slow = waited > 45_000;
  const edit = async () => {
    await leave();
    void navigate('/preferences');
  };

  return (
    <div className="over-video relative flex min-h-dvh flex-col items-center justify-between overflow-clip px-6 pt-[calc(var(--safe-t)+2rem)] pb-[calc(var(--safe-b)+1.75rem)] text-center text-white">
      <div className="absolute inset-0 -z-10 bg-[#080B14]" aria-hidden="true">
        {stream && camera && (
          <Video stream={stream} muted mirrored label="" className="scale-110 opacity-45 blur-2xl" />
        )}
      </div>
      <p className="tabular-nums text-white/80" role="timer">
        {clock(waited)}
      </p>

      <div className="flex flex-col items-center">
        <div className="relative grid size-64 place-items-center short:size-44">
          {[0, 1, 2].map((ring) => (
            <motion.span
              key={ring}
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-2 border-[#a78bfa]"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1.15, opacity: [0, 0.65, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, delay: ring * 1.2, ease: 'easeOut' }}
            />
          ))}
          <motion.div
            className="glass grid size-36 place-items-center rounded-full"
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <BrandMark size={76} />
          </motion.div>
        </div>
        <h1 className="mt-6 min-h-16 text-[1.375rem] font-bold" aria-live="polite">
          {slow
            ? 'Nobody fits right now. We’re still looking.'
            : messages[Math.floor(waited / 4000) % messages.length]}
        </h1>
        {slow && (
          <p className="max-w-xs text-white/80">
            Fewer preferences means more people to meet. It’s up to you.
          </p>
        )}
        <div className="mt-4 flex max-w-sm flex-wrap justify-center gap-2">
          {prefs &&
            describe(prefs)
              .slice(0, 6)
              .map((item) => (
                <Chip key={item} className="bg-white/15 text-white!">
                  {item}
                </Chip>
              ))}
        </div>
      </div>

      <div className="flex w-full max-w-sm gap-3">
        <Button size="lg" icon={SlidersHorizontal} className="flex-1 text-white!" onClick={() => void edit()}>
          Preferences
        </Button>
        <Button size="lg" icon={X} className="flex-1 text-white!" onClick={() => void leave()}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
