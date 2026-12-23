import type { Timestamp } from 'firebase/firestore';

/** Times the server has not confirmed yet count as now. */
export const millis = (value: unknown): number =>
  value && typeof value === 'object' && 'toMillis' in value
    ? (value as Timestamp).toMillis()
    : Date.now();

export const millisMap = (value: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries((value ?? {}) as object).map(([key, at]) => [key, millis(at)]));
