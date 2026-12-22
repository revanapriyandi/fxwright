import {
  Bell,
  BellOff,
  BookOpen,
  Brain,
  CandlestickChart,
  ClipboardList,
  FlaskConical,
  Gauge,
  Globe,
  History,
  Library,
  type LucideIcon,
  MessageCircle,
  Newspaper,
  NotebookPen,
  PanelsTopLeft,
  Pencil,
  ScrollText,
  Settings,
  Table2,
  Wallet,
} from 'lucide-react';

import type { AgentStep } from '@/api/types';
import { t } from '@/lib/i18n';

type Describe = (input: Record<string, unknown>) => string;

const market = (input: Record<string, unknown>): string =>
  [input.symbol, input.timeframe].filter(Boolean).join(' ');

/** What the agent is doing, in words for the owner. */
const STEPS: Partial<Record<string, [LucideIcon, Describe]>> = {
  get_status: [Gauge, () => t('Reads the state of the AI')],
  get_account: [Wallet, () => t('Reads your account')],
  get_markets: [Table2, () => t('Reads the price list')],
  get_chart: [CandlestickChart, (input) => t('Studies {name}', { name: market(input) })],
  get_news: [Newspaper, () => t('Reads the news')],
  get_evidence: [Brain, () => t('Looks at the evidence of the strategies')],
  get_experience: [Brain, () => t('Looks at the experience of the AI')],
  get_results: [History, () => t('Looks at the closed trades')],
  get_decisions: [ClipboardList, () => t('Reads the decisions of the AI')],
  read_article: [BookOpen, () => t('Reads an article')],
  get_library: [Library, () => t('Browses the articles of the community')],
  get_world: [Globe, () => t('Looks at the world economy')],
  get_settings: [Settings, () => t('Reads the settings')],
  get_alerts: [Bell, () => t('Reads the alerts')],
  get_log: [ScrollText, () => t('Reads the log')],
  get_tests: [FlaskConical, () => t('Reads the results of the tests')],
  save_notes: [NotebookPen, () => t('Writes its notes')],
  remove_alert: [BellOff, () => t('Removes an alert')],
  show_article: [BookOpen, () => t('Opens an article for you')],
  open_page: [PanelsTopLeft, () => t('Opens a page for you')],
  tell_owner: [MessageCircle, () => t('Sends you a message')],
  show_chart: [CandlestickChart, (input) => t('Shows {name}', { name: market(input) })],
  draw: [Pencil, (input) => t('Draws on {name}', { name: market(input) })],
  set_alert: [
    Bell,
    ({ symbol, price }) =>
      t('Sets an alert: {name} at {price}', {
        name: String(symbol),
        price: String(price),
      }),
  ],
};

export function describeStep({ tool, input }: AgentStep): [LucideIcon, string] {
  const [Icon, describe] = STEPS[tool] ?? [Gauge, () => tool];
  return [Icon, describe(input)];
}
