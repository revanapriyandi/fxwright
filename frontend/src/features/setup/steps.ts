import { Brain, ListChecks, ShieldCheck, UserRound, Wallet } from 'lucide-react';

import { t } from '@/lib/i18n';

import { CheckStep } from './check/CheckStep';
import { PlanStep } from './plan/PlanStep';
import { AboutStep } from './steps/AboutStep';
import { AccountStep, accountProblem } from './steps/AccountStep';
import { AiStep, aiProblem } from './steps/AiStep';
import type { Step } from './types';

export const STEPS: Step[] = [
  {
    name: t('AI'),
    Icon: Brain,
    title: t('Connect an AI'),
    View: AiStep,
    problem: aiProblem,
  },
  {
    name: t('Account'),
    Icon: Wallet,
    title: t('Choose the account'),
    View: AccountStep,
    problem: accountProblem,
  },
  {
    name: t('About you'),
    Icon: UserRound,
    title: t('About you'),
    next: t('Make my plan'),
    View: AboutStep,
    onNext: ({ planning }) => planning.make(planning.hasAi),
  },
  {
    name: t('Plan'),
    Icon: ListChecks,
    title: t('Your plan'),
    View: PlanStep,
    problem: ({ planning }) =>
      planning.plan ? null : t('Wait for the plan, or make one with fixed rules.'),
  },
  {
    name: t('Check'),
    Icon: ShieldCheck,
    title: t('Check everything and start'),
    View: CheckStep,
  },
];
