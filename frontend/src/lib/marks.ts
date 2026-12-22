// What deserves attention, and why. The same rules for every table and window.
import type {
  AccountTrade,
  Decision,
  Headline,
  JournalLine,
  NewsEvent,
  Trade,
} from '@/api/types';
import type { OpenPosition } from '@/components/account/usePositions';
import type { Mark } from '@/components/table/types';

import { formatPercent } from './format';
import { t } from './i18n';
import { OUTCOMES } from './outcomes';

const NEAR = 0.2; // of the way between stop and target

export function markPosition(position: OpenPosition): Mark | null {
  const { sl, tp, now } = position;
  if (!sl)
    return { tone: 'bad', text: t('No stop loss. The possible loss has no limit.') };
  if (!tp || !now) return null;
  const place = (now - sl) / (tp - sl);
  if (place < NEAR) return { tone: 'warn', text: t('Close to the stop.') };
  return place > 1 - NEAR ? { tone: 'good', text: t('Close to the target.') } : null;
}

export function markEvent({ blocks, mine, impact }: NewsEvent): Mark | null {
  if (blocks) {
    return { tone: 'warn', text: t('The AI opens nothing around this event.') };
  }
  const matters = mine && (impact === 'High' || impact === 'Medium');
  return matters ? { tone: 'info', text: t('Can move a market of the AI.') } : null;
}

export function markDecision({ outcome }: Decision): Mark | null {
  const [tone, text] = OUTCOMES[outcome] ?? ['off', ''];
  return tone === 'off' ? null : { tone, text };
}

/** Points out the best and the worst trade of a list, and losses larger than planned. */
export function markTrades<T extends Trade | AccountTrade>(
  all: T[],
): (trade: T) => Mark | null {
  const results = all.map(({ pnl }) => pnl);
  const [best, worst] = [Math.max(...results), Math.min(...results)];
  return (trade) => {
    if (trade.pnl === best && best > 0) return { tone: 'good', text: t('Best trade') };
    if (trade.pnl === worst && worst < 0) return { tone: 'bad', text: t('Worst trade') };
    const isOver = 'r' in trade && trade.r !== null && trade.r < -1.15;
    return isOver ? { tone: 'warn', text: t('Lost more than planned.') } : null;
  };
}

export function markJournal({ level, source }: JournalLine): Mark | null {
  if (level === '2') return { tone: 'bad', text: t('Error') };
  if (level === '1') return { tone: 'warn', text: t('Warning') };
  return source === 'Trades' ? { tone: 'info', text: t('A trade') } : null;
}

const WORDS: Record<string, RegExp> = {
  USD: /\b(dollar|usd|fed|fomc|powell|treasury|us economy|u\.s\.)\b/i,
  EUR: /\b(euro|eur|ecb|lagarde|euro ?zone|germany|german)\b/i,
  GBP: /\b(pound|sterling|gbp|bank of england|boe|uk economy)\b/i,
  JPY: /\b(yen|jpy|boj|bank of japan|japan)\b/i,
  AUD: /\b(aussie|aud|rba|australia)\b/i,
  CAD: /\b(loonie|cad|boc|bank of canada|canadian dollar)\b/i,
  CHF: /\b(franc|chf|snb|swiss)\b/i,
  XAU: /\b(gold|xau|bullion)\b/i,
};

const MATTERS = 0.6;

/** A headline that can move prices, or that names a currency the bot trades. */
export function markHeadline(
  { title, chance }: Pick<Headline, 'title' | 'chance'>,
  symbols: string[],
): Mark | null {
  const all = symbols.join(' ').toUpperCase();
  const found = Object.entries(WORDS)
    .filter(([code, words]) => all.includes(code) && words.test(title))
    .map(([code]) => code);
  const about = found.length
    ? t('About {names}, which the AI trades.', { names: found.join(', ') })
    : '';
  if (chance && chance >= MATTERS) {
    const share = formatPercent(chance * 100, 0);
    const text = t('Jev: {share} likely to move prices today.', { share });
    return { tone: 'warn', text: `${text} ${about}`.trim() };
  }
  return about ? { tone: 'info', text: about } : null;
}
