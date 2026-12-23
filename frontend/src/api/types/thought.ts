// A decision taken apart: every piece of evidence, and how it was weighed.
import type { AgentRole } from './team';

export interface ThoughtRow {
  id: number;
  time: number;
  symbol: string;
  action: string;
  outcome: string;
}

export type NodeSide = 'for' | 'against' | 'neutral';

export interface EvidenceNode {
  id: string;
  kind: 'signal' | 'news' | 'event' | 'owner' | 'agent' | 'check' | 'incident' | 'talk';
  name: string;
  side: NodeSide;
  text?: string;
  values?: Record<string, unknown> | null;
  source?: string;
  link?: string;
  time?: string;
  missing?: boolean;
  role?: AgentRole;
  counted?: boolean;
  plan?: EventPlan;
  /** How often the answer changed without it. Null until it was measured. */
  weight: number | null;
}

export interface EventPlan {
  title: string;
  currency: string;
  is_out: boolean;
  minutes_from_now: number;
  conditions: string;
  scenarios: {
    if_price_goes: 'up' | 'down';
    beyond: number;
    stop: number;
    target: number;
  }[];
}

export interface Thought extends ThoughtRow {
  decision: {
    action: string;
    reason: string;
    agent: string;
    stop: number | null;
    target: number | null;
    share: number | null;
  };
  nodes: EvidenceNode[];
  links: { from: string; to: string }[];
  problems: { kind: string; about: string; text: string }[];
  influence: Record<string, { changed: number; asked: number }> | null;
  influence_problem: string | null;
  measuring: boolean;
  results: { agent: string; action: string; r: number | null }[];
  price: number | null;
}
