import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppearanceSettings } from '@/types/appearance';

interface AppearanceStore extends AppearanceSettings {
  update: (change: Partial<AppearanceSettings>) => void;
}

// public/theme-init.js reads this key before React starts. Rename both together.
export const useAppearance = create<AppearanceStore>()(
  persist(
    (set) => ({
      theme: 'system',
      reduceTransparency: false,
      reduceMotion: false,
      update: (change) => set(change),
    }),
    { name: 'heylo-appearance', version: 1 },
  ),
);
