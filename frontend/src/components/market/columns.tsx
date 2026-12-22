import type { Instrument } from '@/api/types';
import { Gain } from '@/components/Gain';
import type { Column } from '@/components/table/types';
import { formatChange, formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pipSize } from '@/lib/pip';

import { LivePrice } from './LivePrice';
import { costText, lotText, VERDICTS } from './verdicts';

const RANK = { good: 4, fair: 3, unknown: 2, costly: 1, too_big: 0 };

/** The price list as every trading platform shows it, plus the bot's opinion. */
export const MARKET_COLUMNS: Column<Instrument>[] = [
  { title: t('Market'), cell: ({ name }) => <b>{name}</b>, sortBy: (x) => x.name },
  {
    title: t('Bid'),
    numeric: true,
    cell: ({ name, bid, digits }) => (
      <LivePrice symbol={name} fallback={bid} digits={digits} />
    ),
  },
  {
    title: t('Ask'),
    numeric: true,
    cell: ({ name, ask, digits }) => (
      <LivePrice symbol={name} fallback={ask} digits={digits} side="ask" />
    ),
  },
  {
    from: 'md',
    title: t('Day'),
    numeric: true,
    cell: ({ change }) => <Gain value={change} text={formatChange(change)} />,
    sortBy: (x) => x.change,
  },
  {
    from: 'lg',
    title: t('Spread'),
    numeric: true,
    cell: ({ bid, ask, digits }) =>
      bid ? formatNumber((ask - bid) / pipSize(10 ** -digits), 1) : '–',
  },
  {
    from: 'lg',
    title: t('Opinion of the AI'),
    help: t('Measured with your balance and your risk rules.'),
    cell: ({ rating }) => (rating ? VERDICTS[rating.verdict].name : t('measuring')),
    sortBy: ({ rating }) => (rating ? RANK[rating.verdict] : null),
  },
  {
    from: 'xl',
    title: t('Cost'),
    help: t('The spread in percent of a usual stop.'),
    numeric: true,
    cell: ({ rating }) => (rating ? costText(rating) : '–'),
    sortBy: ({ rating }) => rating?.cost ?? null,
  },
  {
    from: 'xl',
    title: t('Usual lot'),
    numeric: true,
    cell: ({ rating }) => (rating ? lotText(rating) : '–'),
    sortBy: ({ rating }) => rating?.volume ?? null,
  },
  { from: 'xl', title: t('Group'), cell: ({ group }) => group, sortBy: (x) => x.group },
  {
    from: 'xl',
    title: t('Description'),
    wide: true,
    cell: ({ description }) => description,
  },
];
