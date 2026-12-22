import { type ReactElement, Suspense, useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';

import type { AppState } from '@/api/types';
import { Placeholder } from '@/components/Placeholder';
import { DetailProvider } from '@/components/detail/DetailProvider';
import { StatusContext } from '@/components/status';
import { TicketProvider } from '@/components/trade/TicketProvider';
import { agentOpen } from '@/components/agent/ask';
import { StartupDialog } from '@/components/bot/StartupDialog';
import { t } from '@/lib/i18n';
import { later } from '@/lib/later';

import { AlertBell } from './AlertBell';
import { BackgroundWork } from './BackgroundWork';
import { Banner } from './Banner';
import { MobileBar } from './MobileBar';
import { PAGES } from './pages';
import { Rail } from './Rail';
import { Topbar } from './Topbar';

const Agent = later(() => import('@/features/agent/Agent'), 'Agent');

/** After a click on a link the reader starts at the top of the new page. */
function usePageChange(name: string | undefined) {
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (name) document.title = `${name}, FXWright`;
    if (!first.current) {
      main.current?.focus({ preventScroll: true });
      main.current?.scrollTo(0, 0);
    }
    first.current = false;
  }, [name]);
  return main;
}

export function Shell({
  state,
  offline,
}: {
  state: AppState;
  offline: boolean;
}): ReactElement {
  const hasAgent = agentOpen.use();
  const path = useLocation().pathname.split('/')[1];
  const main = usePageChange(PAGES.find((page) => page.path === path)?.name);
  const live = state.status && {
    status: state.status,
    jobs: state.jobs,
  };
  return (
    <StatusContext value={live}>
      <TicketProvider>
        <DetailProvider>
          <div className="flex h-dvh">
            <button
              type="button"
              className="sr-only z-50 rounded bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
              onClick={() => main.current?.focus()}
            >
              {t('Skip to the content')}
            </button>
            <Rail />
            <div className="flex min-w-0 flex-1 flex-col">
              {live && <Topbar />}
              <Banner state={state} offline={offline} />
              <main
                ref={main}
                tabIndex={-1}
                // Positioned, so that hidden texts for screen readers scroll along instead of
                // stretching the document.
                className="relative flex min-h-0 flex-1 flex-col overflow-auto outline-none"
              >
                {live && (
                  <Suspense fallback={<Placeholder chart="m-3 h-96" />}>
                    <Routes>
                      {PAGES.map(({ path: to, Page }) => (
                        <Route key={to} path={to ? `${to}/*` : ''} element={<Page />} />
                      ))}
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                )}
              </main>
              <MobileBar />
            </div>
            {live && hasAgent && (
              <Suspense fallback={null}>
                <Agent />
              </Suspense>
            )}
            {live && <StartupDialog />}
            {live && <BackgroundWork />}
            {live && <AlertBell />}
          </div>
        </DetailProvider>
      </TicketProvider>
    </StatusContext>
  );
}
