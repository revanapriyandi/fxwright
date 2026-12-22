import type { NewsEvent } from '@/api/types';

import { t } from './i18n';

interface Look {
  name: string;
  text: string;
  dot: string;
  rank: number;
}

/** How strongly an event usually moves prices. */
export const IMPACTS: Record<NewsEvent['impact'], Look> = {
  High: {
    name: t('High'),
    text: t('Often moves prices strongly within seconds.'),
    dot: 'bg-down',
    rank: 3,
  },
  Medium: {
    name: t('Medium'),
    text: t('Can move prices when the number surprises.'),
    dot: 'bg-warn',
    rank: 2,
  },
  Low: {
    name: t('Low'),
    text: t('Rarely moves prices.'),
    dot: 'bg-muted-foreground',
    rank: 1,
  },
  Holiday: {
    name: t('Holiday'),
    text: t('Banks are closed, so trading is thinner than usual.'),
    dot: 'bg-primary',
    rank: 0,
  },
};
