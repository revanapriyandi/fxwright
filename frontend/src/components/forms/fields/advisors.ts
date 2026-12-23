import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const NEWS: Field[] = [
  {
    path: 'brain.news.enabled',
    label: t('Take the news into account'),
    kind: 'switch',
  },
  {
    path: 'brain.news.style',
    label: t('Around an important event'),
    help: t(
      'With a plan, an event changes when to enter, where the stop goes and how much is at risk. A release alone never opens a trade.',
    ),
    kind: 'select',
    options: [
      ['plan', t('Trade with a plan')],
      ['avoid', t('Stay out')],
    ],
  },
];

/** Only needed for staying out. */
export const NEWS_PAUSE: Field[] = [
  {
    path: 'brain.news.minutes_before',
    label: t('Before the event'),
    kind: 'number',
    unit: t('minutes'),
    min: 0,
    max: 1440,
    step: 5,
  },
  {
    path: 'brain.news.minutes_after',
    label: t('After the event'),
    kind: 'number',
    unit: t('minutes'),
    min: 0,
    max: 1440,
    step: 5,
  },
  {
    path: 'brain.news.on_error',
    label: t('When the calendar cannot be loaded'),
    kind: 'select',
    options: [
      ['block', t('Do not trade')],
      ['allow', t('Trade anyway')],
    ],
  },
];

export const WORLD: Field[] = [
  {
    path: 'brain.use_global_context',
    label: t('Use world data'),
    help: t('Fear index, policy uncertainty and US interest rates feed the AI model.'),
    kind: 'switch',
  },
  {
    path: 'brain.turmoil.enabled',
    label: t('Hold back when markets panic'),
    kind: 'switch',
  },
  {
    path: 'brain.turmoil.reduce_above_vix',
    label: t('Half size when the VIX is above'),
    kind: 'number',
    min: 1,
    step: 1,
  },
  {
    path: 'brain.turmoil.stop_above_vix',
    label: t('No trades when the VIX is above'),
    kind: 'number',
    min: 1,
    step: 1,
  },
];

export const SECOND_OPINION: Field[] = [
  {
    path: 'brain.llm.enabled',
    label: t('Ask the AI before every trade'),
    kind: 'switch',
  },
];
