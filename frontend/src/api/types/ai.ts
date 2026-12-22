// The JSON shapes of ai/, web/insight.py and brain/experience.py.
export interface AiProvider {
  id: string;
  name: string;
  /** Name of its secret. Empty when it needs none. */
  key: string;
  /** Where to get a key, or the program. */
  console: string;
  one_click: boolean;
  /** The accounts that can answer right now. */
  accounts: number[];
  /** The model to begin with, when that is clear. */
  first: string;
}

export interface AiConnection {
  provider: string;
  model: string;
  /** 1 for the first account at this provider, 2 for the second. */
  account: number;
  url: string;
  light: boolean;
  enabled: boolean;
}

export interface AiHealth {
  /** Today. */
  answers: number;
  failures: number;
  /** Seconds an answer takes on average. */
  seconds?: number;
  resting: boolean;
  until: number;
  kind: '' | 'limit' | 'access' | 'down' | 'request';
  text: string;
}

export interface AiModel {
  id: string;
  name: string;
  /** Dollars per million tokens, read and written. */
  price: [number, number] | null;
}

export interface InsightAnswer {
  gist: string;
  points: string[];
  next: string[];
  mood: 'good' | 'warn' | 'bad' | 'neutral';
  time: number;
}

export interface Experience {
  voices: {
    voice: string;
    doubted: number;
    doubted_r: number;
    passed: number;
    passed_r: number;
    muted: boolean;
  }[];
  /** The result on unseen prices after every round of learning, oldest first. */
  growth: {
    time: number;
    rows: {
      symbol: string;
      strategy: string;
      factor: number | null;
      qualified: boolean;
    }[];
  }[];
  /** How many doubted trades it takes to judge a voice. */
  enough: number;
  lessons: {
    symbol: string;
    strategy: string;
    r: number;
    closed: number;
    lesson: string;
    is_chance: boolean;
  }[];
}
