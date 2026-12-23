import { motion } from 'framer-motion';
import { useId } from 'react';
import { spring } from '@/utils/motion';

interface BrandMarkProps {
  size?: number;
  /** The two halves slide in and meet. */
  animated?: boolean;
}

/** Two people, each reaching out, meeting in the middle. Together they make an H. */
export function BrandMark({ size = 32, animated = false }: BrandMarkProps) {
  const id = useId().replace(/[^\w-]/g, '');
  const person = (side: 1 | -1) => ({
    initial: animated ? { x: side * 30, opacity: 0 } : false,
    animate: { x: 0, opacity: 1 },
    transition: { ...spring.smooth, stiffness: 120, damping: 12, delay: 0.12 },
  });
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}l`} x1="16" y1="12" x2="56" y2="88" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8FC2FF" />
          <stop offset="1" stopColor="#1257E8" />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="84" y1="12" x2="44" y2="88" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4FD0FF" />
          <stop offset="1" stopColor="#2B7BFF" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="16" x2="0" y2="76" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity=".9" />
          <stop offset=".7" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.g {...person(-1)}>
        <path d="M27 23V77M27 50H57" stroke={`url(#${id}l)`} strokeWidth="24" />
        <path d="M20.5 24V60" stroke={`url(#${id}s)`} strokeWidth="2.5" />
      </motion.g>
      <motion.g {...person(1)}>
        <path
          d="M73 23V77M73 50H43"
          stroke={`url(#${id}r)`}
          strokeOpacity=".8"
          strokeWidth="24"
        />
        <path d="M66.5 24V36" stroke={`url(#${id}s)`} strokeWidth="2.5" />
      </motion.g>
    </svg>
  );
}

export function BrandLogo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <BrandMark size={size} />
      <span className="font-extrabold tracking-[-0.045em]" style={{ fontSize: size * 0.78 }}>
        Heylo
      </span>
    </span>
  );
}
