import { Eye, Hand, type LucideIcon, CirclePlay } from 'lucide-react';

import type { AgentPermission } from '@/api/types';
import { t } from '@/lib/i18n';

interface Permission {
  id: AgentPermission;
  name: string;
  text: string;
  Icon: LucideIcon;
}

/** How far the AI may go, in a demo account and with real money alike. */
export const PERMISSIONS: Permission[] = [
  {
    id: 'act',
    name: t('Act directly'),
    text: t('Trades by itself, demo or real.'),
    Icon: CirclePlay,
  },
  {
    id: 'suggest',
    name: t('Suggest'),
    text: t('Waits for your click.'),
    Icon: Hand,
  },
  {
    id: 'look',
    name: t('Only look'),
    text: t('Never trades.'),
    Icon: Eye,
  },
];
