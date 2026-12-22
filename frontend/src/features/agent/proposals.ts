import type { ReactNode } from 'react';

import type { AgentStep } from '@/api/types';
import { formatNumber, formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { sideName } from '@/lib/names';

type Input = AgentStep['input'];

const BOT: Record<string, string> = {
  start: t('Start the AI'),
  stop: t('Stop the AI'),
  learn: t('Let the AI learn now'),
};

const TESTS: Record<string, string> = {
  doctor: t('Check the setup'),
  backtest: t('Replay the past'),
  trial: t('Send a tiny trial order in the demo account'),
};

const ticketOf = ({ ticket }: Input) => ({ n: String(ticket) });

const TITLES: Record<string, (input: Input) => string> = {
  place_order: ({ side, symbol }) => `${sideName(Number(side))} ${String(symbol)}`,
  close_position: (input) => t('Close ticket {n}', ticketOf(input)),
  change_stop: (input) => t('Move the stop of ticket {n}', ticketOf(input)),
  cancel_order: (input) => t('Cancel order {n}', ticketOf(input)),
  set_bot_market: ({ symbol, active }) =>
    active
      ? t('Let the AI trade {name}', { name: String(symbol) })
      : t('Take {name} from the AI', { name: String(symbol) }),
  control_bot: ({ action }) => BOT[String(action)] ?? String(action),
  halt_trading: () => t('Pull the emergency brake'),
  run_test: ({ name }) => TESTS[String(name)] ?? String(name),
  write_rule: ({ name }) => t('Write the rules {name}', { name: String(name) }),
  change_setting: ({ path }) => t('Change the setting {name}', { name: String(path) }),
};

/** What the agent wants to do, in words for the owner. */
export const titleOf = ({ tool, input }: AgentStep): string =>
  TITLES[tool]?.(input) ?? tool;

const levels = ({ sl, tp }: Input): [string, ReactNode][] => [
  [t('Stop loss'), formatPrice(Number(sl))],
  [t('Target'), tp ? formatPrice(Number(tp)) : '–'],
];

export function detailsOf({ tool, input, check }: AgentStep): [string, ReactNode][] {
  if (tool === 'change_setting') return [[t('New value'), JSON.stringify(input.value)]];
  if (tool === 'write_rule') return [[t('Rules in Markdown'), String(input.text)]];
  if (tool === 'change_stop') return levels(input);
  if (tool !== 'place_order') return [];
  const size = check?.volume ? t('{n} lots', { n: formatNumber(check.volume) }) : '–';
  return [[t('Size'), size], [t('Entry'), t('at the current price')], ...levels(input)];
}
