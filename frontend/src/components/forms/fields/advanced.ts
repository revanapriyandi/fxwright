import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const BROKER_DETAILS: Field[] = [
  {
    path: 'broker.server_timezone',
    label: t('Time zone of the broker'),
    help: t(
      'Most brokers follow New York plus 7 hours. The check under Tools tests this.',
    ),
    kind: 'zone',
  },
  {
    path: 'broker.server_offset_hours',
    label: t('Hours added to it'),
    kind: 'number',
    unit: t('hours'),
    step: 0.5,
  },
  {
    path: 'broker.magic',
    label: t('Magic number'),
    help: t('How the AI recognises its own positions. Give each AI its own.'),
    kind: 'number',
    min: 1,
    step: 1,
  },
  {
    path: 'broker.deviation_points',
    label: t('Accepted price change while ordering'),
    kind: 'number',
    unit: t('points'),
    min: 0,
    step: 1,
  },
];

export const SERVICE: Field[] = [
  {
    path: 'service.poll_seconds',
    label: t('Look at the market every'),
    kind: 'number',
    unit: t('seconds'),
    min: 1,
    max: 60,
  },
  {
    path: 'service.watchdog_seconds',
    label: t('Restart when stuck for'),
    kind: 'number',
    unit: t('seconds'),
    min: 60,
  },
  {
    path: 'service.summary_hour',
    label: t('Hour of the daily summary'),
    kind: 'number',
    min: 0,
    max: 23,
    step: 1,
  },
  {
    path: 'brain.max_spread_to_stop',
    label: t('Largest spread compared with the stop'),
    kind: 'number',
    unit: '%',
    scale: 100,
    min: 1,
    max: 50,
  },
];

export const SOURCES: Field[] = [
  { path: 'brain.news.url', label: t('Address of the news calendar') },
  {
    path: 'brain.llm.headline_feeds',
    label: t('Headline feeds for Claude'),
    help: t('One RSS address per line.'),
    kind: 'list',
  },
  {
    path: 'brain.llm.timeout_seconds',
    label: t('Longest wait for Claude'),
    kind: 'number',
    unit: t('seconds'),
    min: 1,
    max: 120,
  },
];
