import {
  Bot,
  CandlestickChart,
  Database,
  Globe,
  MessageCircle,
  MonitorSmartphone,
  Shield,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';

import { t } from '@/lib/i18n';

import { AccessSection } from './sections/AccessSection';
import { AccountSection } from './sections/AccountSection';
import { AdvancedSection } from './sections/AdvancedSection';
import { AiSection } from './sections/AiSection';
import { DataSection } from './sections/DataSection';
import { MarketsSection } from './sections/MarketsSection';
import { MessagesSection } from './sections/MessagesSection';
import { RiskSection } from './sections/RiskSection';
import { WorldSection } from './sections/WorldSection';
import type { Section } from './types';

export const SECTIONS: Section[] = [
  { path: 'account', name: t('Account'), Icon: Wallet, View: AccountSection },
  { path: 'markets', name: t('Markets'), Icon: CandlestickChart, View: MarketsSection },
  { path: 'risk', name: t('Risk'), Icon: Shield, View: RiskSection },
  { path: 'ai', name: t('AI'), Icon: Bot, View: AiSection },
  { path: 'world', name: t('News and world'), Icon: Globe, View: WorldSection },
  { path: 'messages', name: t('Messages'), Icon: MessageCircle, View: MessagesSection },
  {
    path: 'access',
    name: t('Display and access'),
    Icon: MonitorSmartphone,
    View: AccessSection,
  },
  { path: 'data', name: t('Stored data'), Icon: Database, View: DataSection },
  {
    path: 'advanced',
    name: t('Advanced'),
    Icon: SlidersHorizontal,
    View: AdvancedSection,
  },
];
