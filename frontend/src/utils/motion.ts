/** Shared springs, so everything in the app moves with the same weight. */
export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 36, mass: 0.8 },
  smooth: { type: 'spring', stiffness: 260, damping: 30 },
} as const;
