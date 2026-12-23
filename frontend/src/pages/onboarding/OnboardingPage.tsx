import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
  type PanInfo,
} from 'framer-motion';
import { useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { BrandLogo } from '@/components/brand/BrandMark';
import { Button } from '@/components/ui';
import { useResolvedAppearance } from '@/hooks/useApplyAppearance';
import { useOnboarding } from '@/stores/onboarding';
import { spring } from '@/utils/motion';
import { MeetingScene } from './MeetingScene';

const steps = [
  { title: 'Meet Someone New', text: 'Connect with people around the world.' },
  { title: 'Find Your Vibe', text: 'Meet people who share your interests and preferences.' },
  {
    title: 'Your Privacy Matters',
    text: 'Stay in control of your conversations and personal details.',
  },
];
const last = steps.length - 1;
const clamp = (value: number) => Math.min(last, Math.max(0, value));

export default function OnboardingPage() {
  const navigate = useNavigate();
  const setCompleted = useOnboarding((s) => s.setCompleted);
  const { reduceMotion } = useResolvedAppearance();
  const area = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);
  const [index, setIndex] = useState(0);

  const goTo = (target: number) => {
    const next = clamp(target);
    setIndex(next);
    if (reduceMotion) progress.set(next);
    else animate(progress, next, spring.smooth);
  };
  const finish = () => {
    setCompleted(true);
    void navigate('/signup', { replace: true });
  };

  const width = () => area.current?.offsetWidth ?? 1;
  const onPan = (_: PointerEvent, info: PanInfo) => {
    if (!reduceMotion) progress.set(clamp(index - info.offset.x / width()));
  };
  const onPanEnd = (_: PointerEvent, info: PanInfo) => {
    const moved = -info.offset.x / width();
    const flick = Math.abs(info.velocity.x) > 350 ? -Math.sign(info.velocity.x) : 0;
    goTo(index + (flick || Math.round(moved * 1.6)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') goTo(index + 1);
    if (event.key === 'ArrowLeft') goTo(index - 1);
  };

  return (
    <main
      onKeyDown={onKeyDown}
      className="mx-auto flex min-h-dvh max-w-lg flex-col overflow-clip sideways:max-w-3xl px-6 pt-[calc(var(--safe-t)+1rem)] pb-[calc(var(--safe-b)+1.5rem)] sideways:pt-2 sideways:pb-3"
    >
      <header className="flex min-h-11 items-center justify-between">
        <BrandLogo />
        {index < last && (
          <Button variant="plain" className="-mr-4 px-4!" onClick={finish}>
            Skip
          </Button>
        )}
      </header>

      <motion.div
        ref={area}
        onPan={onPan}
        onPanEnd={onPanEnd}
        className="flex flex-1 cursor-grab touch-pan-y flex-col items-center justify-center gap-6 select-none short:gap-2 sideways:flex-row active:cursor-grabbing"
      >
        <MeetingScene progress={progress} />
        <div className="relative h-32 w-full" aria-live="polite">
          {steps.map((step, i) => (
            <StepText key={step.title} {...step} index={i} active={i === index} progress={progress} />
          ))}
        </div>
      </motion.div>

      <footer className="flex flex-col items-center gap-6 short:gap-2 sideways:flex-row sideways:justify-between">
        <div className="flex gap-1">
          {steps.map((step, i) => (
            <StepDot
              key={step.title}
              label={`Step ${i + 1} of ${steps.length}: ${step.title}`}
              index={i}
              active={i === index}
              progress={progress}
              onPress={() => goTo(i)}
            />
          ))}
        </div>
        <Button
          variant="primary"
          size="lg"
          className="w-full sideways:w-64"
          onClick={() => (index === last ? finish() : goTo(index + 1))}
        >
          {index === last ? 'Get Started' : 'Continue'}
        </Button>
      </footer>
    </main>
  );
}

interface StepProps {
  index: number;
  active: boolean;
  progress: MotionValue<number>;
}

function StepText({ title, text, index, active, progress }: StepProps & (typeof steps)[number]) {
  const range = [index - 1, index, index + 1];
  const x = useTransform(progress, range, [90, 0, -90]);
  const opacity = useTransform(progress, [index - 0.6, index, index + 0.6], [0, 1, 0]);
  const Heading = active ? 'h1' : 'h2';
  return (
    <motion.div style={{ x, opacity }} aria-hidden={!active} className="absolute inset-0 text-center">
      <Heading className="text-title">{title}</Heading>
      <p className="mx-auto mt-3 max-w-xs text-[1.0625rem] leading-normal text-ink-2">{text}</p>
    </motion.div>
  );
}

function StepDot({ index, active, progress, label, onPress }: StepProps & { label: string; onPress: () => void }) {
  const near = [index - 1, index, index + 1];
  const width = useTransform(progress, near, [8, 28, 8]);
  const opacity = useTransform(progress, near, [0.35, 1, 0.35]);
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? 'step' : undefined}
      onClick={onPress}
      className="grid h-11 min-w-8 place-items-center"
    >
      <motion.span style={{ width, opacity }} className="block h-2 rounded-full bg-ink" />
    </button>
  );
}
