import { Check } from 'lucide-react';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { spring } from '@/utils/motion';

const base =
  'inline-flex items-center gap-1.5 rounded-full px-3.5 text-[0.875rem] font-medium whitespace-nowrap';

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx(base, 'min-h-8 bg-fill text-ink', className)}>{children}</span>;
}

interface ChoiceChipProps {
  children: ReactNode;
  selected: boolean;
  onChange: (selected: boolean) => void;
  disabled?: boolean;
}

export function ChoiceChip({ children, selected, onChange, disabled }: ChoiceChipProps) {
  return (
    <motion.button
      type="button"
      layout
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onChange(!selected)}
      whileTap={{ scale: 0.95 }}
      transition={spring.snappy}
      className={cx(base, 'min-h-11 disabled:opacity-45', selected ? 'cta' : 'bg-fill text-ink')}
    >
      {selected && <Check size={15} strokeWidth={3} aria-hidden="true" />}
      <motion.span layout="position">{children}</motion.span>
    </motion.button>
  );
}
