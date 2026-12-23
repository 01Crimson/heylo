import type { RouteObject } from 'react-router';
import { AppLayout } from '@/layouts/AppLayout';
import { Guard } from '@/layouts/Guard';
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
      { path: 'not-available', lazy: page(() => import('@/pages/auth/NotAvailablePage')) },
      ...(['terms', 'privacy', 'guidelines'] as const).map((path) => ({
        path,
        lazy: async () => {
          const legal = await import('@/pages/legal/LegalPage');
          return { element: <legal.LegalPage {...legal[path]} /> };
        },
      })),
      {
        element: <Guard key="signedOut" allow="signedOut" />,
        children: [
          { path: 'login', lazy: page(() => import('@/pages/auth/LoginPage')) },
          { path: 'signup', lazy: page(() => import('@/pages/auth/SignupPage')) },
          { path: 'forgot', lazy: page(() => import('@/pages/auth/ForgotPasswordPage')) },
        ],
      },
      {
        element: <Guard key="unverified" allow="unverified" />,
        children: [{ path: 'verify', lazy: page(() => import('@/pages/auth/VerifyEmailPage')) }],
      },
      {
        element: <Guard key="needsProfile" allow="needsProfile" />,
        children: [{ path: 'setup', lazy: page(() => import('@/pages/auth/SetupPage')) }],
      },
      {
        element: <Guard key="suspended" allow="suspended" />,
        children: [{ path: 'suspended', lazy: page(() => import('@/pages/auth/SuspendedPage')) }],
      },
      {
        element: <Guard key="member" allow="member" />,
        children: [
          {
            Component: AppLayout,
            children: [
              { path: 'home', lazy: page(() => import('@/pages/HomePage')) },
              { path: 'feed', lazy: page(() => import('@/pages/FeedPage')) },
              { path: 'people/:uid', lazy: page(() => import('@/pages/PersonPage')) },
              { path: 'posts/:place/:author/:id', lazy: page(() => import('@/pages/PostPage')) },
              { path: 'search', lazy: page(() => import('@/pages/SearchPage')) },
              { path: 'live', lazy: page(() => import('@/pages/live/HostPage')) },
              { path: 'live/:uid', lazy: page(() => import('@/pages/live/WatchPage')) },
              { path: 'friends', lazy: page(() => import('@/pages/FriendsPage')) },
              { path: 'messages', lazy: page(() => import('@/pages/MessagesPage')) },
              { path: 'profile', lazy: page(() => import('@/pages/ProfilePage')) },
              { path: 'profile/edit', lazy: page(() => import('@/pages/EditProfilePage')) },
              { path: 'settings', lazy: page(() => import('@/pages/SettingsPage')) },
              { path: 'preferences', lazy: page(() => import('@/pages/PreferencesPage')) },
              { path: 'notifications', lazy: page(() => import('@/pages/NotificationsPage')) },
              { path: 'messages/:uid', lazy: page(() => import('@/pages/chat/ConversationPage')) },
              { path: 'moderation', lazy: page(() => import('@/pages/admin/AdminPage')) },
              { path: 'settings/calls', lazy: page(() => import('@/pages/settings/CallSettingsPage')) },
              { path: 'settings/privacy', lazy: page(() => import('@/pages/settings/PrivacySettingsPage')) },
              {
                path: 'settings/notifications',
                lazy: page(() => import('@/pages/settings/NotificationSettingsPage')),
              },
              { path: 'settings/help', lazy: page(() => import('@/pages/settings/HelpPage')) },
              { path: 'settings/account', lazy: page(() => import('@/pages/settings/AccountPage')) },
            ],
          },
        ],
      },
      ...(import.meta.env.DEV
        ? [{ path: 'design', lazy: page(() => import('@/pages/DesignSystemPage')) }]
        : []),
      { path: '*', Component: NotFoundPage },
    ],
  },
];
