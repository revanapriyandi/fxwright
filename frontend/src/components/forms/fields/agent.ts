import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const MISSION: Field[] = [
  {
    path: 'agent.mission',
    label: t('What it should take care of'),
    help: t(
      'For example: watch EURUSD and gold, read the news, and trade only when chart and news agree. It counts at every decision.',
    ),
    kind: 'area',
    optional: true,
  },
];

export const THINKING: Field[] = [
  {
    path: 'agent.wake_minutes',
    label: t('Look in between every'),
    help: t(
      'It always decides at the close of a bar. This adds looks in between, and a price alert wakes it as well. 0 means no extra looks.',
    ),
    kind: 'number',
    unit: t('minutes'),
    min: 0,
    max: 1440,
    step: 5,
  },
  {
    path: 'brain.llm.timeout_seconds',
    label: t('Longest time for one decision'),
    help: t('An answer that takes longer is dropped, and nothing opens on that bar.'),
    kind: 'number',
    unit: t('seconds'),
    min: 10,
    max: 240,
    step: 10,
  },
];
