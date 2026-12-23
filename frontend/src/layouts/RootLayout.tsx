import { MotionConfig } from 'framer-motion';
import { Outlet, ScrollRestoration } from 'react-router';
import { AmbientBackground } from '@/components/glass/AmbientBackground';
import { useBackButton } from '@/hooks/useBackButton';
import { useApplyAppearance } from '@/hooks/useApplyAppearance';

export function RootLayout() {
  const { reduceMotion } = useApplyAppearance();
  useBackButton();
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>
      <AmbientBackground />
      <Outlet />
      <ScrollRestoration />
    </MotionConfig>
  );
}
