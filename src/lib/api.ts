import { texts } from '@/texts';

// Yagona API mijoz: hamma sörov şu yerdan. Cookie sessiya şu domenda (same-origin). Xato formati: {error, message}.

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function isUnauthorized(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401;
}

/** Xatoning foydalanuvçiga körsatiladigan matni. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return texts.errors.page;
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { credentials: 'same-origin', ...init });
  } catch {
    throw new ApiError(0, 'network', texts.errors.network);
  }
  const raw = res.status === 204 ? '' : await res.text();
  let data: unknown = undefined;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = undefined;
    }
  }
  if (!res.ok) {
    const b = (data && typeof data === 'object' ? data : {}) as { error?: unknown; message?: unknown };
    const code = typeof b.error === 'string' && b.error ? b.error : `http_${res.status}`;
    const message = typeof b.message === 'string' && b.message ? b.message : texts.errors.http(res.status);
    throw new ApiError(res.status, code, message);
  }
  return data as T;
}

export function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** Fayl bölagi: application/octet-stream va X-Slens-Upload (boşqa sayt CORS siz yubora olmaydigan belgi). */
export function postBlob<T>(path: string, body: Blob): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/octet-stream', 'X-Slens-Upload': '1' },
    body,
  });
}

export const get = <T>(path: string) => api<T>('GET', path);
export const post = <T>(path: string, body?: unknown) => api<T>('POST', path, body ?? {});
export const put = <T>(path: string, body: unknown) => api<T>('PUT', path, body);
export const patch = <T>(path: string, body: unknown) => api<T>('PATCH', path, body);
export const del = <T>(path: string) => api<T>('DELETE', path);

/** Yöl segmenti (papka nomi, id). */
export const seg = (v: string | number) => encodeURIComponent(String(v));

/** Brauzer amallari — testda almaştiriş uçun. */
export const browser = {
  reload: () => window.location.reload(),
};
