// The agent shows things on the owner's screen: markets, indicators and drawings.
import { useEffect, useEffectEvent, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { loadArticle } from '@/api/articles';
import { useIndicators } from '@/api/desk';
import type { AgentState, AgentStep, IndicatorInfo } from '@/api/types';
import { useOpenArticle } from '@/components/article/useOpenArticle';
import { addDrawing } from '@/components/charts/price/drawings/store';
import { showMarket } from '@/components/market/active';

interface ChartInput {
  symbol: string;
  timeframe: string;
  indicators?: string[];
}

interface DrawInput {
  symbol: string;
  shape: 'horizontal' | 'trend';
  price: number;
  time?: number;
  price2?: number;
  time2?: number;
  text: string;
}

function showChart(input: ChartInput, all: IndicatorInfo[]): void {
  const studies = (input.indicators ?? []).flatMap((id) => {
    const info = all.find((one) => one.id === id);
    if (!info) return [];
    const params = Object.fromEntries(info.params.map((one) => [one.name, one.default]));
    return [{ id, params }];
  });
  showMarket(input.symbol, {
    timeframe: input.timeframe,
    ...(studies.length ? { studies } : {}),
  });
}

function draw({ symbol, shape, price, time = 0, price2, time2, text }: DrawInput): void {
  const points = [{ time, price }];
  if (shape === 'trend' && price2 !== undefined && time2 !== undefined) {
    points.push({ time: time2, price: price2 });
  }
  addDrawing(symbol, { shape, points, text, byAgent: true });
}

const isShown = (item: AgentState['items'][number]): item is AgentStep =>
  item.kind === 'show' && item.state === 'done';

/** What each tool does on the screen. */
function useShow(): (step: AgentStep) => void {
  const { data: indicators } = useIndicators();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const openArticle = useOpenArticle();
  return ({ tool, input }) => {
    if (tool === 'show_chart') {
      const wanted = input as unknown as ChartInput;
      showChart(wanted, indicators ?? []);
      if (!pathname.startsWith('/market')) {
        void navigate(`/market/${encodeURIComponent(wanted.symbol)}`);
      }
    }
    if (tool === 'draw') draw(input as unknown as DrawInput);
    if (tool === 'open_page') {
      void navigate(input.page === 'overview' ? '/' : `/${String(input.page)}`);
    }
    if (tool === 'show_article') void loadArticle(String(input.link)).then(openArticle);
  };
}

export function useScreenActions(state: AgentState | undefined): void {
  const show = useEffectEvent(useShow());
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!state) return;
    const steps = state.items.filter(isShown);
    if (!seen.current) {
      // What was shown before this page was opened is not shown again.
      seen.current = new Set(steps.map(({ id }) => id));
      return;
    }
    for (const step of steps) {
      if (seen.current.has(step.id)) continue;
      seen.current.add(step.id);
      show(step);
    }
  }, [state]);
}
