import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const COSTS: Field[] = [
  {
    path: 'costs.commission_per_lot',
    label: t('Commission per lot'),
    help: t('For opening and closing together, in the currency of your account.'),
    kind: 'number',
    min: 0,
  },
  {
    path: 'costs.slippage_ticks',
    label: t('Slippage'),
    help: t('How much worse than expected an order is filled. 10 ticks are 1 pip.'),
    kind: 'number',
    unit: 'tick',
    min: 0,
  },
  {
    path: 'costs.min_spread_ticks',
    label: t('Smallest spread'),
    help: t('Old prices often lack the spread. This much is charged at least.'),
    kind: 'number',
    unit: 'tick',
    min: 0,
  },
  {
    path: 'costs.swap_per_lot_night',
    label: t('Swap per lot and night'),
    kind: 'number',
    min: 0,
  },
];
