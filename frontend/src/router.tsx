import type { RouteObject } from 'react-router';
import { AppLayout } from '@/layouts/AppLayout';
import { RootLayout } from '@/layouts/RootLayout';
import { CrashPage, NotFoundPage } from '@/pages/ErrorPage';
import SplashPage from '@/pages/SplashPage';

const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await load()).default,
});

export const routes: RouteObject[] = [
  {
    Component: RootLayout,
    ErrorBoundary: CrashPage,
    HydrateFallback: () => null,
    children: [
      { index: true, Component: SplashPage },
      { path: 'welcome', lazy: page(() => import('@/pages/onboarding/OnboardingPage')) },
      {
        Component: AppLayout,
        children: [
          { path: 'home', lazy: page(() => import('@/pages/HomePage')) },
          { path: 'friends', lazy: page(() => import('@/pages/FriendsPage')) },
          { path: 'messages', lazy: page(() => import('@/pages/MessagesPage')) },
          { path: 'profile', lazy: page(() => import('@/pages/ProfilePage')) },
          { path: 'settings', lazy: page(() => import('@/pages/SettingsPage')) },
          ...(import.meta.env.DEV
            ? [{ path: 'design', lazy: page(() => import('@/pages/DesignSystemPage')) }]
            : []),
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
];
