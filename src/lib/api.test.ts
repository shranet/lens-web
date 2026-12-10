import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';

function mockFetch(status: number, body: string) {
  const fn = vi.fn(async () => new Response(body || null, { status }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('api', () => {
  it('JSON javob va sórov tanasi', async () => {
    const fn = mockFetch(200, '{"id":1}');
    await expect(api('POST', '/x', { a: 1 })).resolves.toEqual({ id: 1 });
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/x');
    expect(init.body).toBe('{"a":1}');
  });

  it('xato — {error, message}', async () => {
    mockFetch(403, '{"error":"forbidden","message":"Ruxsat yóq"}');
    const err = await api('GET', '/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(403);
    expect((err as ApiError).code).toBe('forbidden');
    expect((err as ApiError).message).toBe('Ruxsat yóq');
  });

  it('JSON bólmagan xato javobi', async () => {
    mockFetch(502, 'Bad Gateway');
    const err = (await api('GET', '/x').catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe('http_502');
    expect(err.message).toContain('502');
  });

  it('tarmoq xatosi', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const err = (await api('GET', '/x').catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(0);
    expect(err.code).toBe('network');
  });
});
