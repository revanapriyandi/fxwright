import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const JEV: Field[] = [
  {
    path: 'brain.jev.enabled',
    label: t('Let Jev check every trade'),
    help: t(
      'Right before a trade it judges the news, sudden shocks and the chart. It can cancel or halve the trade, never open one.',
    ),
    kind: 'switch',
  },
  {
    path: 'brain.jev.route',
    label: t('Access through'),
    kind: 'select',
    options: [
      ['typesafe', 'TypeSafe (console.typesafe.ai)'],
      ['vercel', 'Vercel AI Gateway'],
    ],
  },
];

export const JEV_KEYS: Record<string, Field> = {
  typesafe: {
    path: 'TYPESAFE_API_KEY',
    label: t('API key of TypeSafe'),
    help: t('It stays on this computer, in the file .env.'),
    kind: 'secret',
    optional: true,
  },
  vercel: {
    path: 'AI_GATEWAY_API_KEY',
    label: t('API key of Vercel AI Gateway'),
    help: t('It stays on this computer, in the file .env.'),
    kind: 'secret',
    optional: true,
  },
};

const share = {
  kind: 'number',
  unit: '%',
  scale: 100,
  min: 50,
  max: 100,
  step: 5,
} as const;

export const JEV_LIMITS: Field[] = [
  {
    path: 'brain.jev.shrink_above',
    label: t('Half size when its doubt is above'),
    ...share,
  },
  {
    path: 'brain.jev.cancel_above',
    label: t('No trade when its doubt is above'),
    ...share,
  },
  {
    path: 'brain.jev.on_error',
    label: t('When Jev does not answer'),
    kind: 'select',
    options: [
      ['allow', t('Trade anyway')],
      ['block', t('Do not trade')],
    ],
  },
];
