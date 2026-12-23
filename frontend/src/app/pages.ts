import {
  Activity,
  Bot,
  CandlestickChart,
  ChartNoAxesCombined,
  FlaskConical,
  LayoutDashboard,
  type LucideIcon,
  MonitorPlay,
  Settings,
  Wrench,
} from 'lucide-react';
import { type ComponentType, lazy } from 'react';

import { t } from '@/lib/i18n';

export interface PageEntry {
  path: string;
  Icon: LucideIcon;
  name: string;
  Page: ComponentType;
}

/** Every page of the menu, in order. Adding a page means adding one entry. */
export const PAGES: PageEntry[] = [
  {
    path: '',
    Icon: LayoutDashboard,
    name: t('Overview'),
    Page: lazy(() => import('@/features/overview/OverviewPage')),
  },
  {
    path: 'market',
    Icon: CandlestickChart,
    name: t('Terminal'),
    Page: lazy(() => import('@/features/terminal/TerminalPage')),
  },
  {
    path: 'mt5',
    Icon: MonitorPlay,
    name: 'MetaTrader 5',
    Page: lazy(() => import('@/features/mt5/Mt5Page')),
  },
  {
    path: 'performance',
    Icon: ChartNoAxesCombined,
    name: t('Performance'),
    Page: lazy(() => import('@/features/performance/PerformancePage')),
  },
  {
    path: 'agents',
    Icon: Bot,
    name: t('Agents'),
    Page: lazy(() => import('@/features/agents/AgentsPage')),
  },
  {
    path: 'strategies',
    Icon: FlaskConical,
    name: t('Strategies'),
    Page: lazy(() => import('@/features/strategies/StrategiesPage')),
  },
  {
    path: 'activity',
    Icon: Activity,
    name: t('Activity'),
    Page: lazy(() => import('@/features/activity/ActivityPage')),
  },
  {
    path: 'tools',
    Icon: Wrench,
    name: t('Tools'),
    Page: lazy(() => import('@/features/tools/ToolsPage')),
  },
  {
    path: 'settings',
    Icon: Settings,
    name: t('Settings'),
    Page: lazy(() => import('@/features/settings/SettingsPage')),
  },
];
