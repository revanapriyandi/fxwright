// How agents and pieces of evidence look and are called, the same on every screen.
import {
  Brain,
  CalendarClock,
  type LucideIcon,
  MessageCircle,
  Newspaper,
  Radar,
  Scale,
  ShieldCheck,
  Siren,
  TrendingUp,
  UserRound,
  Zap,
} from 'lucide-react';

import type { WorkerRole } from '@/api/types/team';
import type { EvidenceNode, NodeSide } from '@/api/types/thought';
import { t, tx } from '@/lib/i18n';
import { strategyLabel } from '@/lib/names';

export const ROLES: Record<WorkerRole, { Icon: LucideIcon; name: string }> = {
  research: { Icon: Radar, name: t('gathers facts') },
  decide: { Icon: Brain, name: t('decides') },
  second: { Icon: Scale, name: t('second opinion') },
  guard: { Icon: ShieldCheck, name: t('code, checks the limits') },
  execute: { Icon: Zap, name: t('code, sends the order') },
  owner: { Icon: UserRound, name: t('takes part') },
};

const GIVEN: Record<string, string> = {
  Researcher: t('Researcher'),
  'Decision maker': t('Decision maker'),
  'Risk guard': t('Risk guard'),
  Executor: t('Executor'),
};

/** The names the program gave. Those the owner chose stay as they are. */
export const agentName = (name: string): string => GIVEN[name] ?? name;

const ACTIONS: Record<string, string> = {
  buy: t('Buy'),
  sell: t('Sell'),
  wait: t('Wait'),
  close: t('Close'),
  none: t('No answer'),
};

export const actionName = (action: string): string => ACTIONS[action] ?? action;

export const KINDS: Record<EvidenceNode['kind'], { Icon: LucideIcon; name: string }> = {
  signal: { Icon: TrendingUp, name: t('Signal') },
  news: { Icon: Newspaper, name: t('News') },
  event: { Icon: CalendarClock, name: t('Event') },
  owner: { Icon: UserRound, name: t('Opened by you') },
  agent: { Icon: Scale, name: t('Agent') },
  check: { Icon: ShieldCheck, name: t('Check by code') },
  incident: { Icon: Siren, name: t('Unexpected') },
  talk: { Icon: MessageCircle, name: t('You said') },
};

/** Green and red are kept for money, so agreement has colours and signs of its own. */
export const SIDES: Record<
  NodeSide,
  { sign: string; name: string; stroke: string; fill: string; text: string }
> = {
  for: {
    sign: '+',
    name: t('supports it'),
    stroke: 'stroke-primary',
    fill: 'fill-primary/20',
    text: 'text-primary',
  },
  against: {
    sign: '−',
    name: t('speaks against it'),
    stroke: 'stroke-warn',
    fill: 'fill-warn/20',
    text: 'text-warn',
  },
  neutral: {
    sign: '○',
    name: t('neutral'),
    stroke: 'stroke-muted-foreground',
    fill: 'fill-muted',
    text: 'text-muted-foreground',
  },
};

export function nodeName({ kind, name, text }: EvidenceNode): string {
  if (name === 'trained_model') return t('Trained model');
  if (kind === 'signal') return strategyLabel(name).name;
  if (kind === 'check') return tx(text ?? name);
  if (kind === 'agent') return agentName(name);
  if (kind === 'owner') {
    const [side, symbol] = name.split(' ');
    return `${actionName(side)} ${symbol}`;
  }
  return name;
}
