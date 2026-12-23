import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { routes } from '@/router';
import { useAppearance } from '@/stores/appearance';
import { useOnboarding } from '@/stores/onboarding';
import * as auth from '@/services/auth';
import * as profiles from '@/services/profile';
import { useSession, type SessionStatus } from '@/stores/session';
import type { Profile } from '@/types/user';

vi.mock('@/services/auth');
vi.mock('@/services/profile');

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
const ana: Profile = {
  displayName: 'Ana', username: 'ana_1', age: 25, gender: 'female', country: 'PH',
  languages: ['English'], bio: '', interests: ['Anime'], personalities: [], purposes: [],
  style: 'balanced', photo: '',
};
const as = (status: SessionStatus) =>
  useSession.setState({
    ...useSession.getInitialState(),
    status,
    uid: 'ana',
    email: 'ana@example.com',
    hasPassword: true,
    profile: status === 'member' ? ana : null,
    start: () => {},
  });

beforeEach(() => {
  useAppearance.setState(useAppearance.getInitialState());
  useOnboarding.setState({ completed: false });
  as('member');
});

test('first visit: splash, then all three steps, then sign-up', async () => {
  as('signedOut');
  const user = userEvent.setup();
  const router = open('/');
  await screen.findByRole('heading', { level: 1, name: 'Meet Someone New' }, { timeout: 4000 });
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { level: 1, name: 'Find Your Vibe' });
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { level: 1, name: 'Your Privacy Matters' });
  await user.click(screen.getByRole('button', { name: 'Get Started' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/signup'));
  expect(useOnboarding.getState().completed).toBe(true);
});

test('returning visit skips the introduction', async () => {
  useOnboarding.setState({ completed: true });
  const router = open('/');
  await waitFor(() => expect(router.state.location.pathname).toBe('/home'), { timeout: 4000 });
});

test.each([
  ['signedOut', '/login'],
  ['unverified', '/verify'],
  ['needsProfile', '/setup'],
  ['suspended', '/suspended'],
] as const)('%s people cannot open the app', async (status, path) => {
  as(status);
  const router = open('/home');
  await waitFor(() => expect(router.state.location.pathname).toBe(path));
});

test('someone under 18 is turned away, their login is deleted, and they cannot retry', async () => {
  as('needsProfile');
  vi.mocked(auth.deleteLogin).mockResolvedValue();
  const user = userEvent.setup();
  const router = open('/setup');
  const birth = `${new Date().getUTCFullYear() - 17}-01-01`;
  await user.type(await screen.findByLabelText('Date of birth'), birth);
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'You can’t join Heylo' });
  expect(auth.deleteLogin).toHaveBeenCalled();
  expect(profiles.createAccount).not.toHaveBeenCalled();
  as('signedOut');
  await router.navigate('/signup');
  await waitFor(() => expect(router.state.location.pathname).toBe('/not-available'));
});

test('an adult can fill in a profile and finish', async () => {
  as('needsProfile');
  vi.mocked(profiles.createAccount).mockResolvedValue();
  const user = userEvent.setup();
  open('/setup');
  await user.type(await screen.findByLabelText('Date of birth'), '2000-01-31');
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await user.type(await screen.findByLabelText('Display name'), 'Ana');
  await user.type(screen.getByLabelText('Username'), 'Ana_1');
  await user.selectOptions(screen.getByLabelText('Gender'), 'female');
  await user.selectOptions(screen.getByLabelText('Country'), 'PH');
  await user.click(screen.getByRole('button', { name: 'English' }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await user.click(await screen.findByRole('button', { name: 'Anime' }));
  await user.type(screen.getByLabelText('Search or add your own'), 'Chess{Enter}');
  expect(screen.getByRole('button', { name: 'Finish' })).toBeDisabled();
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Finish' }));
  expect(profiles.createAccount).toHaveBeenCalledWith(
    'ana',
    new Date('2000-01-31T00:00:00Z'),
    expect.objectContaining({
      username: 'ana_1', gender: 'female', country: 'PH', languages: ['English'],
      interests: ['Anime', 'Chess'],
    }),
  );
});

test('a failed login shows a clear message', async () => {
  as('signedOut');
  vi.mocked(auth.logIn).mockRejectedValue(
    Object.assign(new Error('x'), { code: 'auth/invalid-credential' }),
  );
  const user = userEvent.setup();
  open('/login');
  await user.type(await screen.findByLabelText('Email'), 'ana@example.com');
  await user.type(screen.getByLabelText('Password'), 'wrong password');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('aren’t right');
});

test('appearance settings apply at once and are saved', async () => {
  const user = userEvent.setup();
  open('/settings');
  await user.click(await screen.findByRole('radio', { name: 'Light' }));
  await user.click(screen.getByRole('switch', { name: 'Reduce transparency' }));
  await user.click(screen.getByRole('switch', { name: 'Reduce motion' }));
  expect(document.documentElement.dataset).toMatchObject({
    theme: 'light',
    glass: 'solid',
    motion: 'reduced',
  });
  expect(JSON.parse(localStorage.getItem('heylo-appearance') ?? '{}').state).toMatchObject({
    theme: 'light',
    reduceTransparency: true,
    reduceMotion: true,
  });
});

test('the sheet closes on Not now, and Replay reopens the introduction', async () => {
  const user = userEvent.setup();
  const router = open('/settings');
  const opener = await screen.findByRole('button', { name: 'Replay the introduction' });
  await user.click(opener);
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Not now' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(opener).toHaveFocus();
  await user.click(opener);
  await user.click(screen.getByRole('button', { name: 'Replay' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/welcome'));
});

test('every tab opens its page, and unknown addresses say so', async () => {
  const user = userEvent.setup();
  const router = open('/home');
  for (const [name, title] of [['Feed', 'Feed'], ['Friends', 'Friends'], ['Messages', 'Messages'], ['Profile', 'ana_1']] as const) {
    await user.click(await screen.findByRole('link', { name }));
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible();
    expect(screen.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
  }
  await router.navigate('/nope');
  expect(await screen.findByText('This page doesn’t exist')).toBeVisible();
});
