import type { Rating, Verdict } from '@/api/types';
import type { Mark } from '@/components/table/types';
import { formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

interface Opinion {
  name: string;
  why: string;
  tone: Mark['tone'] | null;
}

/** The bot's opinion of a market in words. */
export const VERDICTS: Record<Verdict, Opinion> = {
  good: {
    name: t('Suits your account'),
    why: t('Cheap to trade, and the smallest lot fits your risk.'),
    tone: 'good',
  },
  fair: {
    name: t('Possible'),
    why: t('The spread takes a noticeable part of every trade.'),
    tone: null,
  },
  costly: {
    name: t('Too expensive'),
    why: t('The spread is larger than the AI accepts, so it would skip most trades.'),
    tone: 'warn',
  },
  too_big: {
    name: t('Too large for this account'),
    why: t('Even the smallest lot would risk more than your limit.'),
    tone: 'warn',
  },
  unknown: {
    name: t('Not measured'),
    why: t('There are too few prices yet.'),
    tone: null,
  },
};

export function markOf(rating: Rating | null): Mark | null {
  if (!rating) return null;
  const { tone, name, why } = VERDICTS[rating.verdict];
  return tone && { tone, text: `${name}. ${why}` };
}

export const costText = ({ cost }: Rating): string => formatPercent(cost, 1);
export const lotText = ({ volume }: Rating): string => formatNumber(volume);
