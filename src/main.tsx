import { StrictMode, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider, createTheme } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import './global.css';
import { loadProjects, router } from './router';
import { createQueryClient } from './lib/session';

declare global {
  interface Window {
    __slensMounted?: boolean;
  }
}

const theme = createTheme({ primaryColor: 'indigo', defaultRadius: 'sm' });

function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <ModalsProvider>
          <Notifications position="top-right" />
          {children}
        </ModalsProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root topilmadi');

createRoot(root).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
// index.html dagi işga tuşiş tekşiruvi bundan keyin xabar kórsatmaydi.
window.__slensMounted = true;
// Bosh sahifa bólagi — sessiya tekşiruvi bilan parallel (birinçi ekran tezroq).
void loadProjects().catch(() => undefined);
