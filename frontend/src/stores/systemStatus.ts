import { create } from 'zustand';
import { fetchReadiness } from '@/services/system';
import type { Readiness } from '@/types/system';

interface SystemStatusStore {
  phase: 'checking' | 'answered' | 'unreachable';
  readiness: Readiness | null;
  check: () => Promise<void>;
}

let current: Promise<void> | null = null;

export const useSystemStatus = create<SystemStatusStore>()((set) => ({
  phase: 'checking',
  readiness: null,
  check: () => {
    // Several components may ask at once; they share one request.
    current ??= (async () => {
      set({ phase: 'checking' });
      try {
        set({ phase: 'answered', readiness: await fetchReadiness() });
      } catch {
        set({ phase: 'unreachable', readiness: null });
      } finally {
        current = null;
      }
    })();
    return current;
  },
}));
