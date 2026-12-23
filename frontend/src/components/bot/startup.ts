// The way from "start" to the first watchful minute, in words.
import type { StartStep, Status } from '@/api/types';
import type { Step } from '@/components/Working';
import {
  CandlestickChart,
  ChartNoAxesCombined,
  Globe,
  GraduationCap,
  type LucideIcon,
  Plug,
} from 'lucide-react';
import { formatNumber } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { createStore } from '@/lib/store';

const PRICES = 'prices:';

/** Whether the owner sent the window with the steps to the background. */
export const startupHidden = createStore(false);

export const isGettingReady = ({ bot }: Status): boolean =>
  bot.starting || (bot.running && Boolean(bot.steps));

function nameOf(name: string): string {
  if (name.startsWith(PRICES)) {
    return t('Fetching years of prices: {name}', { name: name.slice(PRICES.length) });
  }
  const names: Record<string, string> = {
    connect: t('Connecting to your account'),
    world: t('Reading VIX and interest rates'),
    markets: t('Reading the charts of your markets'),
    learn: t('Testing the strategies on prices they have never seen'),
  };
  return names[name] ?? name;
}

const ICONS: Record<string, LucideIcon> = {
  connect: Plug,
  world: Globe,
  markets: CandlestickChart,
  learn: GraduationCap,
};

const iconOf = (name: string): LucideIcon =>
  name.startsWith(PRICES) ? ChartNoAxesCombined : ICONS[name];

function resultOf({ facts }: StartStep): string | undefined {
  const { bars, passed, tested, symbols } = facts;
  if (bars !== undefined) return t('{n} bars', { n: formatNumber(bars, 0) });
  if (tested !== undefined) {
    return t('{n} of {all} proven', { n: passed ?? 0, all: tested });
  }
  return symbols?.join(', ');
}

/** What this start will need. A bot that has learned before skips the long part. */
function expected({ learned, markets }: Status): string[] {
  const first = ['connect', 'world', 'markets'];
  if (learned !== null) return first;
  return [...first, ...markets.map(({ symbol }) => PRICES + symbol), 'learn'];
}

export function startSteps(status: Status): Step[] {
  const reported = status.bot.steps ?? [];
  const known = new Set(reported.map(({ name }) => name));
  const open = expected(status).filter((name) => !known.has(name));
  const isBetween = reported.every(({ ended }) => ended);
  return [
    ...reported.map((step): Step => {
      const { name, ended, problem } = step;
      return {
        text: nameOf(name),
        Icon: iconOf(name),
        state: problem ? 'failed' : ended ? 'done' : 'doing',
        note: problem ? tx(problem) : resultOf(step),
      };
    }),
    ...open.map((name, i): Step => {
      const isNext = i === 0 && isBetween;
      return {
        text: nameOf(name),
        Icon: iconOf(name),
        state: isNext ? 'doing' : 'waiting',
      };
    }),
  ];
}
