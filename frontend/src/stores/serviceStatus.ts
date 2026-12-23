import { create } from 'zustand';
import { checkServices } from '@/services/status';
import type { ServiceStatus } from '@/types/status';

interface ServiceStatusStore {
  checking: boolean;
  status: ServiceStatus | null;
  check: () => Promise<void>;
}

let current: Promise<void> | null = null;

export const useServiceStatus = create<ServiceStatusStore>()((set) => ({
  checking: false,
  status: null,
  check: () => {
    // Several components may ask at once; they share one request.
    current ??= (async () => {
      set({ checking: true });
      const status = await checkServices();
      set({ checking: false, status });
      current = null;
    })();
    return current;
  },
}));
