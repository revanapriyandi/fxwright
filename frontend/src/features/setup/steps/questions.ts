// The answers to choose from.
import type { Chip } from '@/components/forms/Chips';
import { t } from '@/lib/i18n';

export const LOSSES = [5, 10, 15, 25];

export const GOALS: Chip[] = [
  { value: 'learn', title: t('Learn first'), text: t('See how it works') },
  { value: 'steady', title: t('Grow slowly'), text: t('Protect the money first') },
  { value: 'bold', title: t('Grow faster'), text: t('Accept bigger swings') },
];

export const STYLES: Chip[] = [
  { value: 'any', title: t('The AI decides'), text: t('Whatever costs least') },
  { value: 'day', title: t('Within a day'), text: t('Many small trades') },
  { value: 'week', title: t('A few a week'), text: t('Open for hours') },
  { value: 'days', title: t('Over days'), text: t('Rare and calm') },
];

export const EXPERIENCES: Chip[] = [
  { value: 'new', title: t('New to it'), text: t('Explain every term') },
  { value: 'some', title: t('Some'), text: t('I know the basics') },
  { value: 'skilled', title: t('A lot'), text: t('Keep it short') },
];

export const INTERESTS: Chip[] = [
  { value: 'major currencies', title: t('Major currencies'), text: 'EURUSD, GBPUSD' },
  { value: 'yen', title: t('Yen'), text: 'USDJPY, EURJPY' },
  { value: 'gold and silver', title: t('Gold and silver'), text: 'XAUUSD' },
  { value: 'stock indices', title: t('Stock indices'), text: 'US500, NAS100' },
  { value: 'crypto', title: 'Crypto', text: 'BTCUSD' },
];
