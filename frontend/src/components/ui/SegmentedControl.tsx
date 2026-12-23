import { motion } from 'framer-motion';
import { useId } from 'react';
import { cx } from '@/utils/cx';
import { spring } from '@/utils/motion';

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Native radio buttons underneath, so arrow keys and screen readers just work. */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  const id = useId();
  return (
    <fieldset className="flex rounded-full bg-fill p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <label
            key={option.value}
            className="relative flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-[0.9375rem] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--focus)]"
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={selected}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {selected && (
              <motion.span
                layoutId={id}
                transition={spring.snappy}
                className="cta absolute inset-0 rounded-full"
              />
            )}
            <span className={cx('relative transition-colors', selected ? 'text-white' : 'text-ink-2')}>
              {option.label}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
