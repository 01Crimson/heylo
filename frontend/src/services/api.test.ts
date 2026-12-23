import { expect, test, vi } from 'vitest';
import { request } from './api';

const reply = (body: string, status: number) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })));

test('returns the data', async () => {
  reply('{"a":1}', 200);
  await expect(request('/x')).resolves.toEqual({ a: 1 });
});

test('turns the server’s error format into an ApiError', async () => {
  reply('{"error":{"code":"taken","message":"Taken.","request_id":"r","fields":{"name":"x"}}}', 409);
  await expect(request('/x')).rejects.toMatchObject({
    code: 'taken',
    message: 'Taken.',
    status: 409,
    fields: { name: 'x' },
  });
});

test('a failed connection reads as unreachable', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('failed'))));
  await expect(request('/x')).rejects.toMatchObject({ code: 'unreachable', status: 0 });
});

test('an empty proxy error is not mistaken for data', async () => {
  reply('', 502);
  await expect(request('/x', { accept: [503] })).rejects.toMatchObject({ code: 'bad_response' });
});

test('503 is data only when the caller accepts it', async () => {
  reply('{"ready":false}', 503);
  await expect(request('/x', { accept: [503] })).resolves.toEqual({ ready: false });
  reply('{"ready":false}', 503);
  await expect(request('/x')).rejects.toMatchObject({ status: 503 });
});
