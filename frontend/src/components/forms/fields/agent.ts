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
  {
    path: 'agent.wake_minutes',
    label: t('Check the mission by itself every'),
    help: t(
      'The assistant of the chat then writes to you unasked. 0 means only when you ask.',
    ),
    kind: 'number',
    unit: t('minutes'),
    min: 0,
    max: 1440,
    step: 5,
  },
];

export const THINKING: Field[] = [
  {
    path: 'team.look_minutes',
    label: t('Look in between every'),
    help: t(
      'The team decides right after the start and at the close of every bar. This adds looks in between, and a price it waits for wakes it as well. 0 means no extra looks.',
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
