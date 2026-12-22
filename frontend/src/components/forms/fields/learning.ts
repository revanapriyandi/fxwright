import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const LEARNING: Field[] = [
  {
    path: 'brain.learning.history_years',
    label: t('Years of history'),
    help: t('More years give a harder exam and take longer to learn.'),
    kind: 'number',
    min: 0.5,
    max: 20,
  },
  {
    path: 'brain.learning.use_indicators',
    label: t('Feed indicators to the model'),
    help: t(
      'RSI, MACD, ADX and others. They did not help on two years of real EURUSD and GBPUSD prices, so this is off. The AI agent and Jev always use them.',
    ),
    kind: 'switch',
  },
  {
    path: 'brain.learning.relearn_hours',
    label: t('Learn again every'),
    kind: 'number',
    unit: t('hours'),
    min: 1,
    max: 1440,
  },
];

export const EVIDENCE: Field[] = [
  {
    path: 'brain.learning.min_trades',
    label: t('Fewest test trades'),
    kind: 'number',
    min: 30,
    step: 1,
  },
  {
    path: 'brain.learning.min_profit_factor',
    label: t('Lowest profit factor'),
    help: t('Money won for every unit lost.'),
    kind: 'number',
    min: 1,
    step: 0.05,
  },
  {
    path: 'brain.learning.min_confidence',
    label: t('Certainty that it is not luck'),
    kind: 'number',
    unit: '%',
    scale: 100,
    min: 80,
    max: 99.9,
  },
  {
    path: 'brain.learning.max_loss_probability',
    label: t('Highest chance of a loss'),
    kind: 'number',
    unit: '%',
    scale: 100,
    min: 1,
    max: 50,
  },
  {
    path: 'brain.learning.folds',
    label: t('Test periods'),
    help: t('Each period is traded by a model that has never seen it.'),
    kind: 'number',
    min: 3,
    max: 20,
    step: 1,
  },
];
