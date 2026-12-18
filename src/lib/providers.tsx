'use client';

import { isServer, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { type ReactNode, useState } from 'react';
import { Toaster } from 'sonner';
import { ApiError } from './api/client';
import { AuthProvider } from './auth/auth-provider';
import { RealtimeProvider } from './realtime';
import { TowerProvider } from './tower-context';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Client errors (404, 403, validation) will not fix themselves.
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;
const getQueryClient = () =>
  isServer ? makeQueryClient() : (browserQueryClient ??= makeQueryClient());

export function Providers({ children, dir }: { children: ReactNode; dir: 'ltr' | 'rtl' }) {
  const [queryClient] = useState(getQueryClient);
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RealtimeProvider>
            <TowerProvider>{children}</TowerProvider>
          </RealtimeProvider>
        </AuthProvider>
        <Toaster
          position={dir === 'rtl' ? 'bottom-left' : 'bottom-right'}
          dir={dir}
          richColors
          closeButton
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
