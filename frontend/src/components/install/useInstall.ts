// From chosen settings to a running bot: save, prepare, check and start, one line per stage.
import { useState } from 'react';
import { toast } from 'sonner';

import { ApiError, get, post, runJob, stopBot } from '@/api/client';
import type { AppState, Check, Values } from '@/api/types';
import { useConfirm } from '@/components/confirm/context';
import { ALONE_WITH_REAL_MONEY, REAL_ACCOUNT } from '@/components/confirm/live';
import { messageOf } from '@/lib/errors';
import { lang, t, tx } from '@/lib/i18n';
import { getPath, setPath } from '@/lib/path';

export interface Choices {
  values: Values;
  secrets: Record<string, string>;
  /** Markdown for the playbook. */
  rules?: string;
  /** A real account, which takes another yes. */
  isReal?: boolean;
  /** Null leaves the start with Windows as it is. */
  autostart: boolean | null;
}

const STAGE = {
  save: t('Saving your choices'),
  practise: t('Learning and simulating 90 days of trading'),
  check: t('Checking the account, the clock and the smallest possible trade'),
  start: t('Starting the AI'),
};

const USED = tx('This practice account has already been used.');

const isPractice = ({ values }: Choices): boolean =>
  (values.broker as { type: string }).type === 'practice';

/** Another kind of account under a running bot would mix two accounts. */
async function stopIfRunning(): Promise<void> {
  const { status } = await get<AppState>('state');
  if (status?.bot.running || status?.bot.starting) await stopBot();
}

async function save({
  values,
  secrets,
  autostart,
  rules,
  isReal,
}: Choices): Promise<void> {
  await stopIfRunning();
  try {
    const isAlone = getPath(values, 'agent.permission') === 'act';
    const config = isReal
      ? setPath({ ...values, accept_live_risk: true }, 'agent.accept_live_risk', isAlone)
      : values;
    await post('settings', { config, secrets, language: lang });
  } catch (error) {
    if (!(error instanceof ApiError) || !error.fields.length) throw error;
    const list = error.fields.map((field) => `${field.path}: ${tx(field.message)}`);
    throw new Error(list.join('. '), { cause: error });
  }
  if (rules?.trim()) await post('playbook', { name: t('My plan'), text: rules });
  if (autostart !== null) await post('autostart', { enable: autostart });
}

async function fillPractice(): Promise<void> {
  try {
    await runJob('practice');
  } catch (error) {
    // Running the setup again must not wipe an account that is already in use.
    if (!messageOf(error).includes(USED)) throw error;
  }
}

export interface Install {
  /** Every stage of this installation, in order. */
  plan: string[];
  done: string[];
  current: string | null;
  checks: Check[] | null;
  error: string | null;
  busy: boolean;
  start: (choices: Choices) => Promise<void>;
}

export function useInstall(onDone: () => void): Install {
  const confirm = useConfirm();
  const [plan, setPlan] = useState<string[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const stage = async <T>(text: string, work: () => Promise<T>): Promise<T> => {
    setCurrent(text);
    const result = await work();
    setDone((all) => [...all, text]);
    setCurrent(null);
    return result;
  };

  /** True when the account can trade, or when the owner wants to start regardless. */
  const checkAccount = async (): Promise<boolean> => {
    const found = await stage(STAGE.check, () => runJob<Check[]>('doctor'));
    if (!found.some((check) => check.ok === false)) return true;
    setChecks(found);
    return confirm({
      title: t('Start in spite of the problems?'),
      text: t(
        'The AI stays safe, but it may not be able to trade until they are solved.',
      ),
      yes: t('Start anyway'),
    });
  };

  /** Real money, and acting alone with it, each take a word typed by hand. */
  const isMeant = async ({ values, isReal }: Choices): Promise<boolean> => {
    if (!isReal) return true;
    if (!(await confirm(REAL_ACCOUNT))) return false;
    const isAlone = getPath(values, 'agent.permission') === 'act';
    return !isAlone || confirm(ALONE_WITH_REAL_MONEY);
  };

  const install = async (choices: Choices): Promise<void> => {
    await stage(STAGE.save, () => save(choices));
    if (isPractice(choices)) {
      await stage(STAGE.practise, fillPractice);
    } else if (!(await checkAccount())) return;
    await stage(STAGE.start, () => post('bot', { action: 'start' }));
    toast.success(t('The AI is starting'));
    onDone();
  };

  const start = async (choices: Choices): Promise<void> => {
    if (!(await isMeant(choices))) return;
    const middle = isPractice(choices) ? STAGE.practise : STAGE.check;
    setPlan([STAGE.save, middle, STAGE.start]);
    setDone([]);
    setChecks(null);
    setError(null);
    setBusy(true);
    try {
      await install(choices);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setCurrent(null);
      setBusy(false);
    }
  };
  return { plan, done, current, checks, error, busy, start };
}
