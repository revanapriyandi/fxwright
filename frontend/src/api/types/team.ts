export type AgentRole = 'research' | 'decide' | 'second';
/** The two parts of the team that are code, not AI. */
export type WorkerRole = AgentRole | 'guard' | 'execute' | 'owner';

export type Feeling =
  | 'calm'
  | 'curious'
  | 'confident'
  | 'doubtful'
  | 'worried'
  | 'surprised'
  | 'happy'
  | 'sad'
  | 'annoyed';

/** An agent as it stands in the settings under `team.members`. */
export interface Member {
  id: string;
  name: string;
  role: AgentRole;
  connection: string;
  instructions: string;
  sources: string[];
  markets: string[];
  say: 'shadow' | 'earned' | 'now';
  enabled: boolean;
  /** Which robot stands for it, from 1. 0 leaves that to the program. */
  look: number;
}

export interface Paired {
  decisions: number;
  differing: number;
  mean: number;
  low: number;
  high: number;
  verdict: 'better' | 'worse' | 'unclear' | 'too few';
}

export interface AgentRecord extends Member {
  key: string;
  asked: number;
  trades: number;
  won: number;
  mean_r: number | null;
  /** The sum of its results after every trade, in R. */
  curve: number[];
  /** How often it knew where the price goes first. Guessing is right half of the time. */
  leans: {
    judged: number;
    right: number;
    /** How many markets these answers are about, the ones nobody trades included. */
    markets: number;
    named_on_average: number | null;
    against_guessing: 'better' | 'worse' | 'unclear' | 'too few';
  };
  /** Other AIs that stood in while this one had no limit left, each judged by itself. */
  reserves: { name: string; leans: AgentRecord['leans'] }[];
  last: {
    answer: { action?: string; reason?: string; findings?: unknown[] } | null;
    problem: string;
    seconds: number;
  } | null;
  standing: {
    counts: boolean;
    doubted: number;
    doubted_r: number;
    doubts_needed: number;
    muted: boolean;
  };
  against_lead: Paired | null;
}

export interface Incident {
  time: number;
  kind: string;
  symbol: string;
  what: string;
  did: string;
}

export interface TeamOverview {
  members: AgentRecord[];
  /** Differing decisions before a comparison says anything. */
  enough: number;
  leader: 'ai' | 'strategies';
  benched_since: number | null;
  /** 1 is the normal size; smaller after losses. */
  size: number;
  closed_early: { trades: number; mean_r: number | null };
  owner_positions: 'count' | 'manage';
  incidents: Incident[];
}

export type StepState = 'waiting' | 'working' | 'done' | 'failed' | 'skipped';

export interface LiveStep {
  id: string;
  name: string;
  role: WorkerRole;
  state: StepState;
  text: string;
  /** What an agent would do. */
  vote?: string;
  feeling?: Feeling | '';
  started?: number;
  ended?: number;
}

export interface Round {
  why: string;
  started: number;
  ended: number | null;
  result: string;
  /** The team is asked again below the first and above the second price. 0: no such price. */
  wake?: [number, number];
  plan?: {
    action: string;
    price: number;
    stop: number;
    target: number;
    lots: number | null;
  } | null;
  steps: LiveStep[];
}

export interface FeedLine {
  n: number;
  time: number;
  symbol: string;
  id: string;
  name: string;
  role: WorkerRole;
  state: StepState;
  text: string;
}

export interface TalkLine {
  n: number;
  time: number;
  /** The id of an agent, or `owner`. */
  who: string;
  text: string;
  symbol: string;
  feeling: Feeling | '';
}

export interface TeamLive {
  rounds: Record<string, Round>;
  feed: FeedLine[];
  /** What each of them keeps an eye on between two decisions, by id. */
  duties: Record<string, string>;
  /** The clock of the server, in seconds. */
  now: number;
  /** What was said at the table, the owner included. */
  talk: TalkLine[];
  /** Agents that are about to answer the owner. */
  replying: string[];
}

export interface Attempt {
  answer: {
    action?: string;
    reason?: string;
    stop?: number;
    target?: number;
    findings?: { what: string; title?: string }[];
  } | null;
  seconds: number;
}
