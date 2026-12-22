// Names people understand for the words the bot uses internally.
import { t } from './i18n';

interface Label {
  name: string;
  text: string;
}

const DECISION = {
  name: t('AI decision'),
  text: t('The AI weighed all evidence and decided by itself.'),
};

const STRATEGIES: Record<string, Label> = {
  ai_forecast: {
    name: t('AI forecast'),
    text: t('A model trained on your market estimates the chance that a trade wins.'),
  },
  trend_breakout: {
    name: t('Trend breakout'),
    text: t('Joins a move when the price leaves its recent range in a trend.'),
  },
  session_breakout: {
    name: t('Session breakout'),
    text: t('Trades the push out of the quiet night range when London opens.'),
  },
  mean_reversion: {
    name: t('Return to average'),
    text: t('Expects a stretched price to come back in a calm market.'),
  },
};

export function strategyLabel(id: string): Label {
  if (id === 'ai_agent') return DECISION;
  return STRATEGIES[id] ?? { name: id.replaceAll('_', ' '), text: '' };
}

/** One fixed colour per strategy, the same in every chart. */
export function strategyColor(id: string, index: number): string {
  const slot = Object.keys(STRATEGIES).indexOf(id);
  return `var(--series-${slot >= 0 ? slot + 1 : 5 + (index % 4)})`;
}

const PROFILES: Record<string, Label> = {
  conservative: {
    name: t('Careful'),
    text: t('Small losses, slow changes. The best start for most people.'),
  },
  standard: {
    name: t('Balanced'),
    text: t('Twice the risk of careful, for accounts that can take bigger swings.'),
  },
  'small-account': {
    name: t('Small account'),
    text: t('For balances so small that the minimum lot is already a large bet.'),
  },
};

export const profileLabel = (id: string): Label => PROFILES[id] ?? { name: id, text: '' };

export const sideName = (side: number): string => (side > 0 ? t('Buy') : t('Sell'));

export const TIMEFRAMES: [code: string, name: string][] = [
  ['M5', t('{n} minutes', { n: 5 })],
  ['M15', t('{n} minutes', { n: 15 })],
  ['M30', t('{n} minutes', { n: 30 })],
  ['H1', t('1 hour')],
  ['H4', t('{n} hours', { n: 4 })],
  ['D1', t('1 day')],
];

export const PRACTICE_SYMBOLS = ['EURUSD', 'GBPUSD', 'AUDUSD', 'USDCAD'];
