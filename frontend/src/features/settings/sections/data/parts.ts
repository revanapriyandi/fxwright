// What the program stores, in the order of how much it would be missed.
import {
  BookOpenText,
  Brain,
  GraduationCap,
  KeyRound,
  LineChart,
  type LucideIcon,
  NotebookText,
  Settings2,
} from 'lucide-react';

import type { DataPart, Stored } from '@/api/types';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

interface Part {
  id: DataPart;
  Icon: LucideIcon;
  name: string;
  text: string;
  amount: (stored: Stored) => string;
}

const count = (value: number): string => formatNumber(value, 0);

export const PARTS: Part[] = [
  {
    id: 'journal',
    Icon: NotebookText,
    name: t('Trades and decisions'),
    text: t('The journal, the results and the equity curve. Your broker keeps its own.'),
    amount: ({ journal }) =>
      t('{n} trades, {m} decisions', {
        n: count(journal.trades),
        m: count(journal.decisions),
      }),
  },
  {
    id: 'experience',
    Icon: Brain,
    name: t('Experience of the AI'),
    text: t('Lessons, the record of its opinions, its notes and summaries.'),
    amount: ({ experience }) =>
      t('{n} lessons, {m} opinions', {
        n: count(experience.lessons),
        m: count(experience.opinions),
      }),
  },
  {
    id: 'models',
    Icon: GraduationCap,
    name: t('Trained models'),
    text: t('It learns again from the prices at the next start.'),
    amount: ({ models }) => t('{n} models', { n: count(models.models) }),
  },
  {
    id: 'prices',
    Icon: LineChart,
    name: t('Price history'),
    text: t('Downloaded again from your broker when it is needed.'),
    amount: ({ prices }) => `${formatNumber(prices.megabytes)} MB`,
  },
  {
    id: 'playbook',
    Icon: BookOpenText,
    name: t('Playbook'),
    text: t('All of your rules for the AI.'),
    amount: ({ playbook }) => t('{n} files', { n: count(playbook.files) }),
  },
  {
    id: 'keys',
    Icon: KeyRound,
    name: t('Keys and sign-ins'),
    text: t('AI keys, Telegram, the password of the account and of this interface.'),
    amount: ({ keys }) => t('{n} saved', { n: count(keys.keys) }),
  },
  {
    id: 'settings',
    Icon: Settings2,
    name: t('Settings'),
    text: t('Back to the beginning. The setup opens again.'),
    amount: ({ settings }) => t('{n} markets', { n: count(settings.markets) }),
  },
];
