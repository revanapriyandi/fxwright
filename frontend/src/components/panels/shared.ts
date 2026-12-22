// Panels that every desk can show. A page only decides which ones it starts with.
// Each one is loaded when it is first shown.
import type { DeskTab } from '@/components/desk/types';
import { t } from '@/lib/i18n';
import { later } from '@/lib/later';

const TABLE = 'h-80';

export const SHARED_PANELS: DeskTab[] = [
  {
    id: 'chart',
    title: t('Chart'),
    View: later(() => import('./ChartPanels'), 'MainChart'),
    height: 'h-[32rem]',
  },
  {
    id: 'more',
    title: t('Another chart'),
    View: later(() => import('./ChartPanels'), 'ExtraChart'),
    height: 'h-[28rem]',
    many: true,
  },
  {
    id: 'markets',
    title: t('Markets'),
    View: later(() => import('./MarketsPanel'), 'MarketsPanel'),
    height: 'h-96',
  },
  {
    id: 'signals',
    title: t('AI signals'),
    View: later(() => import('./SignalsPanel'), 'SignalsPanel'),
  },
  {
    id: 'experience',
    title: t('Experience'),
    View: later(() => import('./ExperiencePanel'), 'ExperiencePanel'),
    height: 'h-96',
  },
  {
    id: 'size',
    title: t('Position size'),
    View: later(() => import('./SizePanel'), 'SizePanel'),
  },
  {
    id: 'limits',
    title: t('Safety limits'),
    View: later(() => import('./LimitsPanel'), 'LimitsPanel'),
  },
  {
    id: 'curve',
    title: t('Account curve'),
    View: later(() => import('./EquityPanel'), 'EquityPanel'),
    height: TABLE,
  },
  {
    id: 'days',
    title: t('Trading days'),
    View: later(() => import('./DaysPanel'), 'DaysPanel'),
  },
  {
    id: 'positions',
    title: t('Trades'),
    View: later(() => import('./PositionsPanel'), 'PositionsPanel'),
  },
  {
    id: 'exposure',
    title: t('Exposure'),
    View: later(() => import('./ExposurePanel'), 'ExposurePanel'),
  },
  {
    id: 'history',
    title: t('Trade history'),
    View: later(() => import('./HistoryPanel'), 'HistoryPanel'),
    height: TABLE,
  },
  {
    id: 'decisions',
    title: t('Decisions'),
    View: later(() => import('./DecisionsPanel'), 'DecisionsPanel'),
    height: TABLE,
  },
  {
    id: 'news',
    title: t('News'),
    View: later(() => import('./HeadlinesPanel'), 'HeadlinesPanel'),
    height: TABLE,
  },
  {
    id: 'calendar',
    title: t('Calendar'),
    View: later(() => import('./CalendarPanel'), 'CalendarPanel'),
    height: TABLE,
  },
  {
    id: 'world',
    title: t('World mood'),
    View: later(() => import('./WorldPanel'), 'WorldPanel'),
  },
  {
    id: 'company',
    title: t('Company'),
    View: later(() => import('./CompanyPanel'), 'CompanyPanel'),
  },
  {
    id: 'alerts',
    title: t('Alerts'),
    View: later(() => import('./AlertsPanel'), 'AlertsPanel'),
    height: TABLE,
  },
  {
    id: 'articles',
    title: t('Articles'),
    View: later(() => import('./HeadlinesPanel'), 'ArticlesPanel'),
    height: TABLE,
  },
  {
    id: 'code',
    title: 'Code Base',
    View: later(() => import('./HeadlinesPanel'), 'CodePanel'),
    height: TABLE,
  },
  {
    id: 'experts',
    title: t('Experts'),
    View: later(() => import('./JournalPanel'), 'ExpertsPanel'),
    height: TABLE,
  },
  {
    id: 'journal',
    title: t('Journal'),
    View: later(() => import('./JournalPanel'), 'JournalPanel'),
    height: TABLE,
  },
];
