import { beforeEach, expect, test, vi } from 'vitest';

const getDoc = vi.hoisted(() => vi.fn());
vi.mock('firebase/app', () => ({ initializeApp: (config: unknown) => ({ config }) }));
vi.mock('firebase/firestore/lite', () => ({ getDoc, doc: vi.fn(), getFirestore: vi.fn() }));

const serve = (body: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(body)));
const check = async () => (await import('./status')).checkServices();

beforeEach(() => {
  vi.resetModules();
  serve('{"projectId":"heylo","apiKey":"k"}');
});

test('everything answers', async () => {
  getDoc.mockResolvedValue({});
  await expect(check()).resolves.toEqual({ firebase: 'up', database: 'up' });
});

test.each([
  ['permission-denied', 'rules_missing'],
  ['not-found', 'not_created'],
  ['unavailable', 'offline'],
])('database error %s is reported as %s', async (code, database) => {
  getDoc.mockRejectedValue(Object.assign(new Error(code), { code }));
  await expect(check()).resolves.toEqual({ firebase: 'up', database });
});

test('a page instead of settings means Firebase is not connected, and retrying works', async () => {
  serve('<!doctype html>');
  const { checkServices } = await import('./status');
  await expect(checkServices()).resolves.toEqual({ firebase: 'not_set_up', database: 'unknown' });
  serve('{"projectId":"heylo","apiKey":"k"}');
  getDoc.mockResolvedValue({});
  await expect(checkServices()).resolves.toEqual({ firebase: 'up', database: 'up' });
});
