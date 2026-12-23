import { motion, useTransform, type MotionValue } from 'framer-motion';
import { EyeOff, LockKeyhole } from 'lucide-react';

const orb =
  'absolute top-1/2 left-1/2 -mt-[5.5rem] -ml-[5.5rem] size-44 rounded-full shadow-[inset_0_2px_3px_rgba(255,255,255,.65),inset_0_-14px_30px_rgba(255,255,255,.14)]';

/**
 * One picture for all three steps, driven by the swipe itself (progress runs 0 to 2):
 * two people start apart, overlap on what they share, then one draws a privacy screen.
 */
export function MeetingScene({ progress }: { progress: MotionValue<number> }) {
  const steps = [0, 1, 2];
  const leftX = useTransform(progress, steps, [-82, -46, -46]);
  const rightX = useTransform(progress, steps, [82, 46, 46]);
  const leftY = useTransform(progress, steps, [-26, 0, 0]);
  const rightY = useTransform(progress, steps, [26, 0, 0]);
  const hello = useTransform(progress, [0, 0.45], [1, 0]);
  const shared = useTransform(progress, [0.45, 1, 1.45], [0, 1, 0]);
  const sharedScale = useTransform(progress, [0.45, 1, 1.45], [0.8, 1, 0.8]);
  const paneY = useTransform(progress, [1, 2], [230, 0]);
  const paneOpacity = useTransform(progress, [1, 1.35], [0, 1]);

  return (
    <div className="relative h-72 w-full max-w-sm shrink-0 short:-my-9 short:scale-75 sideways:-my-12 sideways:w-1/2 sideways:scale-[.67]" aria-hidden="true">
      <motion.div
        style={{ x: leftX, y: leftY }}
        className={`${orb} grid place-items-center bg-[radial-gradient(circle_at_32%_24%,#c4b0ff,#8b5cf6_48%,#5b4ee0)]`}
      >
        <motion.span style={{ opacity: hello }} className="text-[1.375rem] font-bold text-white">
          Kumusta!
        </motion.span>
      </motion.div>
      <motion.div
        style={{ x: rightX, y: rightY }}
        className={`${orb} grid place-items-center bg-[radial-gradient(circle_at_32%_24%,rgba(165,243,252,.92),rgba(34,211,238,.7)_46%,rgba(99,102,241,.78))]`}
      >
        <motion.span style={{ opacity: hello }} className="text-[1.375rem] font-bold text-[#080B14]">
          Hello!
        </motion.span>
      </motion.div>

      <motion.div
        style={{ opacity: shared, scale: sharedScale }}
        className="absolute inset-0 flex flex-col items-center justify-center gap-2"
      >
        {['Anime', 'Gaming', 'K-Pop'].map((name) => (
          <span
            key={name}
            className="rounded-full bg-white px-3 py-1 text-[0.8125rem] font-semibold text-[#12152A]"
          >
            {name}
          </span>
        ))}
      </motion.div>

      <motion.div
        style={{ y: paneY, opacity: paneOpacity }}
        className="absolute inset-0 m-auto h-40 w-64"
      >
        <div className="glass flex size-full flex-col justify-center gap-3 rounded-[1.75rem] bg-[#080B14]/60! px-5 text-white">
          <LockKeyhole size={24} className="mb-1" />
          {['Exact birthday', 'Email and location'].map((name) => (
            <span key={name} className="flex items-center justify-between text-[0.9375rem] font-medium">
              {name}
              <EyeOff size={18} />
            </span>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
