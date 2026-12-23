import { motion, type HTMLMotionProps } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { tapFeedback } from '@/utils/haptics';
import { spring } from '@/utils/motion';
import { Spinner } from './Spinner';

const variants = {
  primary: 'cta',
  glass: 'glass text-ink',
  plain: 'text-link',
  danger: 'glass text-bad',
};
const sizes = {
  md: 'min-h-11 px-5 text-[0.9375rem]',
  lg: 'min-h-14 px-7 text-[1.0625rem]',
};

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: ReactNode;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  icon?: LucideIcon;
  loading?: boolean;
  block?: boolean;
}

export function Button({
  children,
  variant = 'glass',
  size = 'md',
  icon: Icon,
  loading = false,
  block = false,
  className,
  disabled,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={spring.snappy}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={(event) => {
        tapFeedback();
        onClick?.(event);
      }}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] disabled:opacity-50',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : Icon && <Icon size={19} aria-hidden="true" />}
      {children}
    </motion.button>
  );
}

interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  icon: LucideIcon;
  /** Read aloud by screen readers. */
  label: string;
}

export function IconButton({ icon: Icon, label, className, ...rest }: IconButtonProps) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.9 }}
      transition={spring.snappy}
      className={cx(
        'glass inline-grid size-11 shrink-0 place-items-center rounded-full text-ink disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      <Icon size={20} aria-hidden="true" />
    </motion.button>
  );
}
