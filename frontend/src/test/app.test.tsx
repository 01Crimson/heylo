import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { routes } from '@/router';
import { useAppearance } from '@/stores/appearance';
import { useOnboarding } from '@/stores/onboarding';
import { checkServices } from '@/services/status';
import { useServiceStatus } from '@/stores/serviceStatus';
import type { ServiceStatus } from '@/types/status';

vi.mock('@/services/status', () => ({ checkServices: vi.fn() }));

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
const report = (status: ServiceStatus) => vi.mocked(checkServices).mockResolvedValue(status);

beforeEach(() => {
  useAppearance.setState(useAppearance.getInitialState());
  useOnboarding.setState({ completed: false });
  useServiceStatus.setState({ checking: false, status: null });
  report({ firebase: 'up', database: 'up' });
});

test('first visit: splash, then all three steps, then home', async () => {
  const user = userEvent.setup();
  const router = open('/');
  await screen.findByRole('heading', { level: 1, name: 'Meet Someone New' }, { timeout: 4000 });
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { level: 1, name: 'Find Your Vibe' });
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { level: 1, name: 'Your Privacy Matters' });
  await user.click(screen.getByRole('button', { name: 'Get Started' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/home'));
  expect(useOnboarding.getState().completed).toBe(true);
});

test('returning visit skips the introduction', async () => {
  useOnboarding.setState({ completed: true });
  const router = open('/');
  await waitFor(() => expect(router.state.location.pathname).toBe('/home'), { timeout: 4000 });
});

test('home shows what Firebase reports, and can check again', async () => {
  report({ firebase: 'up', database: 'rules_missing' });
  open('/home');
  expect(await screen.findByText('Rules missing')).toBeVisible();

  report({ firebase: 'up', database: 'up' });
  await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
  await waitFor(() => expect(screen.getAllByText('Running')).toHaveLength(3));
});

test('a site without Firebase never claims the database is running', async () => {
  report({ firebase: 'not_set_up', database: 'unknown' });
  open('/home');
  expect(await screen.findByText('Not connected')).toBeVisible();
  expect(screen.getByText('Unknown')).toBeVisible();
  expect(screen.getAllByText('Running')).toHaveLength(1);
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
  for (const name of ['Friends', 'Messages', 'Profile']) {
    await user.click(await screen.findByRole('link', { name }));
    expect(await screen.findByRole('heading', { level: 1, name })).toBeVisible();
    expect(screen.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
  }
  await router.navigate('/nope');
  expect(await screen.findByText('This page doesn’t exist')).toBeVisible();
});
