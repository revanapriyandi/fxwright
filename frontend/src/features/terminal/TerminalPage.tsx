import { type ReactElement, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Route, Routes } from 'react-router';

import { Desk } from '@/components/desk/Desk';
import { column, type DeskNode, row, tabs } from '@/components/desk/types';
import { activeChart, showMarket } from '@/components/market/active';
import { Page } from '@/components/Page';
import { SHARED_PANELS } from '@/components/panels/shared';
import { t } from '@/lib/i18n';

const LOWER = [
  'positions',
  'exposure',
  'history',
  'news',
  'calendar',
  'company',
  'alerts',
  'articles',
  'code',
  'experts',
  'journal',
  'decisions',
  'world',
];

const LAYOUT: DeskNode = row([
  column([tabs(['chart', 'markets']), tabs(LOWER, { size: 28, collapsible: true })], 80),
  column(
    [
      tabs(['signals', 'experience', 'limits'], { size: 42, collapsible: true }),
      tabs(['size'], { collapsible: true }),
    ],
    20,
  ),
]);

/** A link to a market chooses it, and the address follows the chosen market. */
function useAddress(): void {
  const { symbol: wanted } = useParams();
  const { symbol } = activeChart.use();
  const navigate = useNavigate();
  useEffect(() => {
    if (wanted && wanted !== activeChart.get().symbol) showMarket(wanted);
  }, [wanted]);
  useEffect(() => {
    // The effect above may have just followed the address, so ask for the latest choice.
    const { symbol: chosen } = activeChart.get();
    if (chosen && chosen !== wanted) {
      void navigate(`/market/${encodeURIComponent(chosen)}`, { replace: true });
    }
    // Only a change of the chosen market moves the address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);
}

function Terminal(): ReactElement {
  useAddress();
  return (
    <Page title={t('Terminal')} quiet fill>
      <Desk id="terminal-3" tabs={SHARED_PANELS} layout={LAYOUT} />
    </Page>
  );
}

/** The trading desk: everything MetaTrader 5 shows, together with the bot and the AI. */
export default function TerminalPage(): ReactElement {
  return (
    <Routes>
      <Route path=":symbol?" element={<Terminal />} />
    </Routes>
  );
}
