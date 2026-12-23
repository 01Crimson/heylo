import { motion } from 'framer-motion';
import { PhoneOff } from 'lucide-react';
import { Avatar } from '@/components/profile/Avatar';
import { Button, Chip } from '@/components/ui';
import { countryFlag, countryName } from '@/data/options';
import { useCall } from '@/stores/call';
import { useSession } from '@/stores/session';
import { spring } from '@/utils/motion';

/** Shown for a moment when a match is made, and while a friend's phone rings. */
export function FoundScreen() {
  const { other, phase, leave } = useCall();
  const mine = useSession((s) => s.profile?.interests ?? []);
  const shared = (other?.interests ?? []).filter((item) => mine.includes(item));
  const ringing = phase === 'ringing';
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={spring.smooth}
        className="flex flex-col items-center"
      >
        <Avatar photo={other?.photo ?? ''} name={other?.displayName ?? ''} size={148} />
        <p className="mt-6 text-ink-2" role="status">
          {ringing ? 'Calling…' : phase === 'connecting' ? 'Connecting…' : 'You matched with'}
        </p>
        <h1 className="text-title mt-1">
          {other ? `${other.displayName}, ${other.age}` : 'Someone new'}
        </h1>
        {other?.country && (
          <p className="mt-1 text-ink-2">
            {countryFlag(other.country)} {countryName(other.country)}
          </p>
        )}
        {shared.length > 0 && (
          <div className="mt-5 flex max-w-xs flex-wrap justify-center gap-2">
            {shared.map((item) => (
              <Chip key={item}>{item}</Chip>
            ))}
          </div>
        )}
        {ringing && (
          <Button variant="danger" size="lg" icon={PhoneOff} className="mt-10" onClick={() => void leave()}>
            Cancel
          </Button>
        )}
      </motion.div>
    </div>
  );
}
