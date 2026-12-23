import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface OnboardingStore {
  completed: boolean;
  setCompleted: (completed: boolean) => void;
}

export const useOnboarding = create<OnboardingStore>()(
  persist(
    (set) => ({ completed: false, setCompleted: (completed) => set({ completed }) }),
    { name: 'heylo-onboarding', version: 1 },
  ),
);
