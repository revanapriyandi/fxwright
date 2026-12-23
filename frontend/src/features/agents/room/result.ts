// The words and prices on the table, worked out from the plan the bot reports.
import type { Round } from '@/api/types/team';
import { actionName, agentName } from '@/components/team/look';
import { formatNumber, formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { OUTCOMES } from '@/lib/outcomes';

import type { Level } from './hologram';
import type { Seated } from './scenery';
import type { Outcome } from './verdict';

const LONGEST = 62; // letters of the reason

const cut = (text: string): string =>
  text.length > LONGEST ? `${text.slice(0, LONGEST - 1)}…` : text;

const isTrade = (action: string): boolean => action === 'buy' || action === 'sell';

/** The prices drawn into the chart: those of the trade, or those the team waits for. */
export function levelsOf(round: Round | undefined): Level[] {
  const { plan, wake = [0, 0] } = round ?? {};
  const levels: Level[] =
    plan && isTrade(plan.action)
      ? [
          { name: t('Entry'), price: plan.price, colour: 'foreground' },
          { name: t('Target'), price: plan.target, colour: 'up' },
          { name: t('Stop'), price: plan.stop, colour: 'down' },
        ]
      : wake.map((price) => ({ name: t('Waits here'), price, colour: 'primary' }));
  return levels.filter(({ price }) => price > 0);
}

/** How many of those who answered want the same as the one who decides. */
function agreement(steps: Seated[], action: string): string {
  const votes = steps.map(({ vote }) => vote).filter(Boolean);
  if (votes.length < 2) return '';
  const same = votes.filter((vote) => vote === action).length;
  return `${same}/${votes.length}`;
}

function figuresOf(round: Round, steps: Seated[]): Outcome['figures'] {
  const { plan } = round;
  if (!plan) return [];
  const votes = agreement(steps, plan.action);
  const agreed = votes ? [{ name: t('Agree'), value: votes }] : [];
  if (!isTrade(plan.action)) {
    const waits = levelsOf(round).map(({ price }) => formatPrice(price));
    return [{ name: t('Looks again at'), value: waits.join('  /  ') || '–' }, ...agreed];
  }
  return [
    { name: t('Entry'), value: formatPrice(plan.price) },
    { name: t('Stop'), value: formatPrice(plan.stop) },
    { name: t('Target'), value: formatPrice(plan.target) },
    ...agreed,
  ];
}

const ARROWS: Partial<Record<string, 'up' | 'down'>> = { buy: 'up', sell: 'down' };

function talking(steps: Seated[]): Pick<Outcome, 'title' | 'text'> {
  const said = steps.filter(({ vote }) => vote);
  const names = said.map(({ name }) => agentName(name)).join(', ');
  return {
    title: t('Under discussion'),
    text: names ? t('Has answered: {names}', { names }) : t('They look at the evidence'),
  };
}

/** Why it ended like this: what stopped it, or else the reason of the one who decides. */
function reasonOf(steps: Seated[]): string {
  const failed = steps.find(({ state }) => state === 'failed');
  const lead = steps.find(({ role }) => role === 'decide')?.text ?? '';
  return tx(failed?.text ?? lead.slice(lead.indexOf(':') + 1).trim());
}

/** While they talk, the table says so. After that it keeps the result until the next round. */
export function outcomeOf(steps: Seated[], round: Round | undefined): Outcome {
  const open: Omit<Outcome, 'title' | 'text'> = {
    arrow: null,
    figures: [],
    isOpen: true,
  };
  if (!round) {
    return { ...open, title: t('No decision yet'), text: t('The agents are on watch') };
  }
  if (round.ended === null) return { ...open, ...talking(steps) };
  const { plan, result } = round;
  const outcome = OUTCOMES[result]?.[1] ?? result;
  const why = reasonOf(steps);
  if (!plan) return { ...open, title: outcome, text: cut(why), isOpen: false };
  const lots = plan.lots ? `, ${formatNumber(plan.lots)} lot` : '';
  return {
    title: actionName(plan.action),
    arrow: ARROWS[plan.action] ?? null,
    // "Wait. Waited." would say the same twice.
    text: cut(ARROWS[plan.action] ? `${outcome}${lots}. ${why}` : why),
    figures: figuresOf(round, steps),
    isOpen: false,
  };
}
