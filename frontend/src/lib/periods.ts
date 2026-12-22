import { t } from './i18n';

export type Period = '7' | '30' | '90' | '0';

/** Days to look back. 0 means everything. */
export const PERIODS: [Period, string][] = [
  ['7', t('7 days')],
  ['30', t('30 days')],
  ['90', t('90 days')],
  ['0', t('All')],
];
