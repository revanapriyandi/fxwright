import type { ReactElement } from 'react';

import { useAiBudgets } from '@/api/lab';
import type { AiBudget, AiBudgets } from '@/api/types';
import { Scroll } from '@/components/desk/Scroll';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { Note } from '@/components/Note';
import { StatusBadge, type Tone } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

import { AiLogo } from './AiLogo';
import { LimitBars, whenOf } from './LimitBars';

function stateOf(one: AiBudget, answers: string): [Tone, string] {
  if (!one.enabled) return ['off', t('Switched off')];
  if (one.resting && one.kind === 'access') return ['bad', t('Sign in again')];
  if (one.resting && one.kind === 'limit') {
    return ['warn', t('Used up until {time}', { time: whenOf(one.until) })];
  }
  if (one.resting) return ['warn', t('Rests until {time}', { time: whenOf(one.until) })];
  if (one.id === answers) return ['good', t('Answers now')];
  return ['off', one.light ? t('For light work') : t('In reserve')];
}

function Row({ one, answers }: { one: AiBudget; answers: string }): ReactElement {
  const [tone, text] = stateOf(one, answers);
  return (
    <li className="grid gap-3 border-b py-3 first:pt-0 last:border-0 last:pb-0">
      <div className="flex items-center gap-3">
        <AiLogo id={one.provider} className="size-6 shrink-0" />
        <span className="grid min-w-0 flex-1 leading-tight">
          <b className="truncate text-sm font-medium">
            {one.name}
            {one.account > 1 && ` ${t('account {n}', { n: one.account })}`}
          </b>
          <small className="truncate text-xs text-muted-foreground">
            {one.model}
            {one.answers > 0 &&
              ` · ${t('{n} answers today, {seconds} s each', {
                n: one.answers,
                seconds: formatNumber(one.seconds ?? 0, 1),
              })}`}
          </small>
        </span>
        <StatusBadge tone={tone} text={text} />
      </div>
      <LimitBars budget={one} />
    </li>
  );
}

/** Says what happens when the first one runs out, while there is still time. */
function Gap({ budgets }: { budgets: AiBudgets }): ReactElement | null {
  const { connections, answers, spare } = budgets;
  const working = connections.filter((one) => one.enabled && !one.light);
  if (answers && working.length > 1) return null;
  const text = !answers
    ? t('No AI can answer now, so nothing opens. Stops and loss limits go on working.')
    : t('When {name} runs out, nobody takes over.', { name: working[0]?.name ?? '' });
  return (
    <Note tone={answers ? 'warn' : 'bad'}>
      <span>
        {text}{' '}
        {spare.length > 0 &&
          t('Signed in on this computer already: {names}.', {
            names: spare.map((id) => id[0].toUpperCase() + id.slice(1)).join(', '),
          })}
      </span>
      <Button asChild size="sm" variant="outline" className="justify-self-start">
        <a href="#/settings/ai" className="no-underline!">
          {t('Add a reserve')}
        </a>
      </Button>
    </Note>
  );
}

/** Who answers now, what each AI has left, and who steps in. */
export function AiLimits(): ReactElement {
  const budgets = useAiBudgets();
  return (
    <Scroll>
      <Loaded query={budgets}>
        {(found) => (
          <div className="grid gap-4">
            <Gap budgets={found} />
            <ol aria-label={t('AIs in the order of trust')}>
              {found.connections.map((one) => (
                <Row key={one.id} one={one} answers={found.answers} />
              ))}
            </ol>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              {t('How they take turns')}
              <HelpTip
                about={t('How they take turns')}
                text={t(
                  'The first one answers. When its limit is used up, the next one steps in and gives the work back by itself. A reserve is asked at closed bars, prices the AI named, jumps and news, and not for routine looks. Each AI keeps a record of its own.',
                )}
              />
            </div>
          </div>
        )}
      </Loaded>
    </Scroll>
  );
}
