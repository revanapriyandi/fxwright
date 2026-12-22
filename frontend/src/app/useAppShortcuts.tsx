import { useTheme } from 'next-themes';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';

import { useMarkets } from '@/api/desk';
import { useBotAction } from '@/api/mutations';
import { agentOpen } from '@/components/agent/ask';
import { useConfirm } from '@/components/confirm/context';
import { useDetail } from '@/components/detail/context';
import { activeChart } from '@/components/market/active';
import { answer, type Shortcut, useShortcuts } from '@/components/shortcuts/registry';
import { ShortcutHelp } from '@/components/shortcuts/ShortcutHelp';
import { useTicket } from '@/components/trade/context';
import { t } from '@/lib/i18n';

import { PAGES } from './pages';

const FRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'];

/** Moves the main chart to shorter or longer bars. */
function useFrameStep(): (step: 1 | -1) => void {
  const { data } = useMarkets({ limit: 1 });
  const frames = data?.timeframes ?? FRAMES;
  return (step) =>
    activeChart.set((old) => {
      const next = frames[frames.indexOf(old.timeframe) + step];
      return next ? { ...old, timeframe: next } : old;
    });
}

function useBrake(): () => void {
  const confirm = useConfirm();
  const { mutate } = useBotAction();
  return () =>
    void confirm({
      title: t('Pull the emergency brake?'),
      text: t('The AI closes its trades and opens nothing until you release it.'),
      yes: t('Stop trading'),
      danger: true,
    }).then((sure) => sure && mutate('halt'));
}

function useTradingKeys(): Shortcut[] {
  const ticket = useTicket();
  const step = useFrameStep();
  const brake = useBrake();
  const order = (side: 1 | -1) => (): void =>
    ticket({ symbol: activeChart.get().symbol, side });
  const group = t('Chart and trades');
  return [
    { group, keys: 'B', text: t('Prepare a buy order'), run: order(1) },
    { group, keys: 'S', text: t('Prepare a sell order'), run: order(-1) },
    { group, keys: '[', text: t('Shorter bars'), run: () => step(-1) },
    { group, keys: ']', text: t('Longer bars'), run: () => step(1) },
    { group, keys: 'Shift H', text: t('Pull the emergency brake'), run: brake },
  ];
}

/** The shortcuts that work everywhere. Returns what shows them all. */
export function useAppShortcuts(): () => void {
  const navigate = useNavigate();
  const show = useDetail();
  const { resolvedTheme, setTheme } = useTheme();
  const group = t('General');
  const help = (): void =>
    show({ title: t('Keyboard shortcuts'), body: <ShortcutHelp /> });
  useShortcuts([
    { group, keys: '?', text: t('Show these shortcuts'), run: help },
    {
      group,
      keys: 'A',
      text: t('Open or close the AI agent'),
      run: () => agentOpen.set((open) => !open),
    },
    {
      group,
      keys: 'D',
      text: t('Dark or light colours'),
      run: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
    },
    ...PAGES.map(({ path, name }, i) => ({
      group: t('Pages'),
      keys: String(i + 1),
      text: name,
      run: () => void navigate(`/${path}`),
    })),
    ...useTradingKeys(),
  ]);
  useEffect(() => {
    document.addEventListener('keydown', answer);
    return () => document.removeEventListener('keydown', answer);
  }, []);
  return help;
}
