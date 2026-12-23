import { motion } from 'framer-motion';
import { cx } from '@/utils/cx';
import { spring } from '@/utils/motion';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  labelledBy: string;
  describedBy?: string;
}

export function Switch({ checked, onChange, labelledBy, describedBy }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className={cx(
        // The ::after gives a full-size touch target around the smaller track.
        'relative flex h-8 w-[3.25rem] shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 after:absolute after:-inset-2',
        checked ? 'justify-end bg-[var(--cta-from)]' : 'justify-start bg-ink-3/45',
      )}
    >
      <motion.span
        layout
        transition={spring.snappy}
        className="size-7 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,.28)]"
      />
    </button>
  );
}
