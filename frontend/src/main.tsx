import './styles/index.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from 'next-themes';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';

import { ApiError } from '@/api/client';
import { App } from '@/app/App';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { ConfirmProvider } from '@/components/confirm/ConfirmProvider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { lang } from '@/lib/i18n';

document.documentElement.lang = lang;

const queries = new QueryClient({
  defaultOptions: {
    queries: {
      // Only a lost connection is worth another try; every other answer is final.
      retry: (count, error) =>
        error instanceof ApiError && error.status === 0 && count < 2,
    },
  },
});

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queries}>
        <ThemeProvider attribute="class" defaultTheme="dark" storageKey="fxwright-theme">
          <MotionConfig reducedMotion="user">
            <TooltipProvider>
              <ErrorBoundary>
                <ConfirmProvider>
                  <HashRouter>
                    <App />
                  </HashRouter>
                  <Toaster position="top-right" />
                </ConfirmProvider>
              </ErrorBoundary>
            </TooltipProvider>
          </MotionConfig>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}
