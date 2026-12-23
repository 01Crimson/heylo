import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { BrandMark } from '@/components/brand/BrandMark';
import { useResolvedAppearance } from '@/hooks/useApplyAppearance';
import { useOnboarding } from '@/stores/onboarding';

/** Phase 2 checks the saved session here before choosing where to go. */
export default function SplashPage() {
  const navigate = useNavigate();
  const completed = useOnboarding((s) => s.completed);
  const { reduceMotion } = useResolvedAppearance();

  useEffect(() => {
    const timer = setTimeout(
      () => void navigate(completed ? '/home' : '/welcome', { replace: true }),
      reduceMotion ? 500 : 1500,
    );
    return () => clearTimeout(timer);
  }, [completed, navigate, reduceMotion]);

  return (
    <main className="grid min-h-dvh place-items-center">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="flex flex-col items-center"
      >
        <div className="glass grid size-36 place-items-center rounded-[2.5rem]">
          <BrandMark size={92} animated />
        </div>
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.4 }}
          className="mt-6 text-[2rem] font-extrabold tracking-[-0.04em]"
        >
          Heylo
        </motion.h1>
      </motion.div>
    </main>
  );
}
