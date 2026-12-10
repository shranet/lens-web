import { MutationCache, QueryCache, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { ApiError, errorMessage, get, isUnauthorized, post } from './api';
import type { Me } from './types';
import { texts } from '@/texts';

export const meKey = ['me'] as const;

declare module '@tanstack/react-query' {
  interface Register {
    // silent — xato sahifaning ózida kórsatiladi (global bildiriş yóq); noLogout — 401 sessiya tugaşi emas (login, parol).
    mutationMeta: { silent?: boolean; noLogout?: boolean };
  }
}

export function notifyError(err: unknown) {
  notifications.show({ color: 'red', title: texts.common.errorTitle, message: errorMessage(err) });
}

export function notifyOk(message: string) {
  notifications.show({ color: 'green', message });
}

export function createQueryClient(): QueryClient {
  // 401 — sessiya tugagan: joriy user null bóladi, RequireAuth /login ga qaytaradi.
  const logout = () => client.setQueryData(meKey, null);
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (err) => {
        if (isUnauthorized(err)) logout();
      },
    }),
    mutationCache: new MutationCache({
      onError: (err, _vars, _ctx, mutation) => {
        if (isUnauthorized(err) && !mutation.meta?.noLogout) {
          logout();
          return;
        }
        if (!mutation.meta?.silent) notifyError(err);
      },
    }),
    defaultOptions: {
      queries: {
        retry: (count, err) => count < 2 && !(err instanceof ApiError && err.status >= 400 && err.status < 500),
        refetchOnWindowFocus: false,
      },
    },
  });
  return client;
}

/** Joriy user; kirilmagan bólsa null (401 xato emas). */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async () => {
      try {
        return await get<Me>('/me');
      } catch (err) {
        if (isUnauthorized(err)) return null;
        throw err;
      }
    },
    staleTime: 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { login: string; password: string }) => post<Me>('/auth/login', v),
    meta: { silent: true, noLogout: true },
    onSuccess: (me) => {
      qc.clear();
      qc.setQueryData(meKey, me);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => post<unknown>('/auth/logout'),
    onSettled: () => {
      qc.clear();
      qc.setQueryData(meKey, null);
    },
  });
}
