import type { ComponentType } from 'react';
import { createBrowserRouter, isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Shell } from './Shell';
import { isChunkError } from './lib/logic';
import { ChunkErrorScreen, ErrorAlert, PageLoader } from './lib/ui';
import { texts } from './texts';

// Har sahifa — öz bölagi (route lazy). Bölak yuklanmasa — «Yuklab bölmadi — qayta uriniş» (sahifa qayta yuklanadi);
// xato elementi Shell içida (menyu körinib turadi).

type PageModule = { default: ComponentType };
const page = (load: () => Promise<PageModule>) => async () => ({ Component: (await load()).default });

function RouteError() {
  const err = useRouteError();
  if (isChunkError(err)) return <ChunkErrorScreen />;
  if (isRouteErrorResponse(err) && err.status === 404) return <ErrorAlert error={new Error('404')} />;
  console.error('slens: sahifa xatosi', err);
  return <ErrorAlert error={err instanceof Error ? err : new Error(texts.errors.page)} />;
}

export const loadProjects = () => import('./pages/Projects');

export const router = createBrowserRouter([
  {
    path: '/login',
    lazy: page(() => import('./pages/Login')),
    errorElement: <RouteError />,
    HydrateFallback: PageLoader,
  },
  {
    // OAuth rozilik (Claude Code /mcp → Authenticate): menyusiz, öz kiriş tekşiruvi bilan.
    path: '/authorize',
    lazy: page(() => import('./pages/Authorize')),
    errorElement: <RouteError />,
    HydrateFallback: PageLoader,
  },
  {
    // Ulaşilgan fayl: login va menyusiz (havola egasi slens ga kirmagan bölişi mumkin).
    path: '/s/:token',
    lazy: page(() => import('./pages/Share')),
    errorElement: <RouteError />,
    HydrateFallback: PageLoader,
  },
  {
    // Git diff: menyusiz, butun ekran (telefonda keng sahifa, pinch-zoom bilan).
    path: '/p/:folder/diff',
    lazy: page(() => import('./pages/Diff')),
    errorElement: <RouteError />,
    HydrateFallback: PageLoader,
  },
  {
    path: '/',
    element: <Shell />,
    HydrateFallback: PageLoader,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, lazy: page(loadProjects) },
          { path: 'p/:folder', lazy: page(() => import('./pages/Project')) },
          { path: 'profile', lazy: page(() => import('./pages/Profile')) },
          { path: 'admin/status', lazy: page(() => import('./pages/admin/Status')) },
          { path: 'admin/scripts', lazy: page(() => import('./pages/admin/Scripts')) },
          { path: 'admin/scripts/:name', lazy: page(() => import('./pages/admin/Script')) },
          { path: 'admin/users', lazy: page(() => import('./pages/admin/Users')) },
          { path: 'admin/servers', lazy: page(() => import('./pages/admin/Servers')) },
          { path: 'admin/projects', lazy: page(() => import('./pages/admin/Projects')) },
          { path: 'admin/dev', lazy: page(() => import('./pages/admin/Dev')) },
          { path: 'admin/python', lazy: page(() => import('./pages/admin/Python')) },
          { path: 'admin/python/:id', lazy: page(() => import('./pages/admin/PythonJob')) },
          { path: 'admin/audit', lazy: page(() => import('./pages/admin/Audit')) },
          { path: '*', Component: () => <ErrorAlert error={new Error('404')} /> },
        ],
      },
    ],
  },
]);
