// The JSON shapes of web/agent: the work of the agent.
import type { OrderCheck } from './trading';

export interface AgentText {
  kind: 'user' | 'text' | 'error' | 'wake';
  id?: string;
  time: number;
  text: string;
}

export interface AgentStep {
  kind: 'look' | 'show' | 'act';
  id: string;
  time: number;
  tool: string;
  input: Record<string, unknown>;
  state: 'working' | 'waiting' | 'done' | 'declined' | 'failed';
  text?: string;
  check?: OrderCheck;
}

export type AgentPermission = 'look' | 'suggest' | 'act';

export interface AgentState {
  /** Whether the chosen AI can answer. */
  ready: boolean;
  /** The connection that answered last. */
  by: string;
  permission: AgentPermission;
  /** Its own trades, in multiples of the risk. */
  record: { trades: number; won: number; mean_r: number | null; failing: boolean };
  /** Why it asks although it may act directly. */
  held: string | null;
  mission: string;
  next_wake: number | null;
  notes: string;
  busy: boolean;
  items: (AgentText | AgentStep)[];
}
