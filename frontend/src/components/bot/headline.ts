import type { Status } from '@/api/types';
import { formatTime } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

import { isGettingReady, startSteps } from './startup';

export interface Headline {
  state: 'awake' | 'asleep' | 'halted';
  title: string;
  text: string;
}

function haltedLine(reason: string, running: boolean): Headline {
  const values = { reason: tx(reason) };
  return {
    state: 'halted',
    title: t('Trading is halted'),
    text: running
      ? t('Reason: {reason}. Nothing new is opened until you allow it.', values)
      : t('Reason: {reason}. The AI is also switched off.', values),
  };
}

function offLine(hasPositions: boolean): Headline {
  return {
    state: 'asleep',
    title: t('The AI is off'),
    text: hasPositions ? t('Open positions keep their stop loss.') : '',
  };
}

function awakeLine(status: Status): Headline {
  const { unresolved, weekend, positions, next_decision } = status;
  if (unresolved) {
    return {
      state: 'awake',
      title: t('The AI is checking an order'),
      text: t(
        'The answer of the broker was lost. Nothing new is opened until it is clear.',
      ),
    };
  }
  if (weekend) {
    return {
      state: 'awake',
      title: t('The market is closed'),
      text: t('Continues when it opens again'),
    };
  }
  return {
    state: 'awake',
    title: positions.length ? t('The AI is in the market') : t('The AI is on watch'),
    text: t('Decides at {time}', { time: formatTime(next_decision) }),
  };
}

/** The state of the bot in one sentence. */
export function headline(status: Status): Headline {
  const { bot, halted, positions } = status;
  if (bot.stopping) {
    return {
      state: 'asleep',
      title: t('The AI is stopping'),
      text: '',
    };
  }
  if (isGettingReady(status)) {
    const step = startSteps(status).find(({ state }) => state !== 'done');
    return {
      state: 'awake',
      title: t('The AI is getting ready'),
      text: step?.text ?? '',
    };
  }
  if (halted) return haltedLine(halted, bot.running);
  return bot.running ? awakeLine(status) : offLine(positions.length > 0);
}
