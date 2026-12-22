import { type ReactElement, useCallback } from 'react';

import { useAlertAdder } from '@/components/account/useAlertAdder';
import { PriceChart } from '@/components/charts/price/PriceChart';
import type { ChartSetup } from '@/components/charts/price/types';
import { usePanelData } from '@/components/desk/panel';
import { activeChart } from '@/components/market/active';
import { useStatus } from '@/components/status';
import { useTicket } from '@/components/trade/context';

import { pickedStop } from './SizePanel';

function useActions(symbol: string) {
  const ticket = useTicket();
  const addAlert = useAlertAdder();
  return {
    onOrder: (price: number) => ticket({ symbol, price }),
    onAlert: (price: number) => addAlert({ symbol, price, note: '' }),
    onPickStop: (price: number) => pickedStop.set({ symbol, price }),
  };
}

/** The chart that follows the chosen market. */
export function MainChart(): ReactElement {
  const { markets } = useStatus();
  const setup = activeChart.use();
  const symbol = setup.symbol || markets[0].symbol;
  const actions = useActions(symbol);
  const change = useCallback(
    (next: Partial<ChartSetup>) =>
      activeChart.set((old) => ({ ...old, symbol, ...next })),
    [symbol],
  );
  return <PriceChart setup={{ ...setup, symbol }} onChange={change} actions={actions} />;
}

/** Another chart with a market of its own. There can be as many as the screen can hold. */
export function ExtraChart(): ReactElement {
  const { markets } = useStatus();
  const [setup, setSetup] = usePanelData<ChartSetup>(() => {
    const main = activeChart.get();
    // Start with a market that is not on the screen yet.
    const other = markets.find(({ symbol }) => symbol !== main.symbol) ?? markets[0];
    return { ...main, symbol: other.symbol };
  });
  const actions = useActions(setup.symbol);
  return (
    <PriceChart
      setup={setup}
      onChange={(next) => {
        const now = { ...setup, ...next };
        setSetup(now, `${now.symbol} ${now.timeframe}`);
      }}
      actions={actions}
    />
  );
}
