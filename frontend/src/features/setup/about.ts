import type { AgentPermission } from '@/api/types';

/** What only the owner can know. The AI makes the plan from it. */
export interface About {
  goal: 'learn' | 'steady' | 'bold';
  /** The most that may be lost in total, in percent. */
  loss_pct: number;
  style: 'any' | 'day' | 'week' | 'days';
  experience: 'new' | 'some' | 'skilled';
  interests: string[];
  permission: AgentPermission;
  /** Anything else, in their own words. */
  note: string;
  /** Answers to the questions of the AI, by question. */
  answers: Record<string, string>;
}

export const FIRST_ABOUT: About = {
  goal: 'steady',
  loss_pct: 10,
  style: 'any',
  experience: 'new',
  interests: [],
  permission: 'act',
  note: '',
  answers: {},
};
