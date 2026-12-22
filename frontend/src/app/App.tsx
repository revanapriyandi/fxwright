import { lazy, type ReactElement, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';

import { ApiError } from '@/api/client';
import { useAppState } from '@/api/queries';
import { LoadingScreen } from '@/components/LoadingScreen';
import { ConnectProvider } from '@/components/mt5/ConnectProvider';

import { LoginPage } from './LoginPage';
import { OfflinePage } from './OfflinePage';
import { Shell } from './Shell';

const SetupPage = lazy(() => import('@/features/setup/SetupPage'));

/** Decides who owns the screen: login, installer or the normal pages. */
export function App(): ReactElement {
  const { data: state, error } = useAppState();
  // The setup shows the terminals itself, so a window on top would only repeat it.
  const isSetup = useLocation().pathname.startsWith('/setup');
  if (error instanceof ApiError && error.status === 401) return <LoginPage />;
  if (!state) return error ? <OfflinePage message={error.message} /> : <LoadingScreen />;
  const pages = state.configured ? (
    <Shell state={state} offline={error !== null} />
  ) : (
    <Navigate to="/setup" replace />
  );
  return (
    <ConnectProvider
      isWanted={!isSetup && (!state.configured || state.status?.practice === true)}
    >
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="setup" element={<SetupPage />} />
          <Route path="*" element={pages} />
        </Routes>
      </Suspense>
    </ConnectProvider>
  );
}
