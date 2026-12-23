import { Eye, ThumbsDown, ThumbsUp } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import type { Thought } from '@/api/types/thought';
import { actionName, agentName } from '@/components/team/look';
import { Button } from '@/components/ui/button';
import { formatR } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const FAULTS = new Set(['missing', 'stale', 'mismatch']);

function verdictOf(isSound: boolean, r: number | null | undefined): string {
  if (r === null || r === undefined) {
    return isSound
      ? t('Soundly made. The result is still open.')
      : t('Made with faults.');
  }
  if (r === 0) return isSound ? t('Soundly made.') : t('Made with faults.');
  if (r > 0) {
    return isSound
      ? t('Soundly made, and it went well.')
      : t('Made with faults, and lucky.');
  }
  return isSound
    ? t('Soundly made, and unlucky. One loss proves nothing.')
    : t('Made with faults, and it went badly.');
}

/** First a judgement of one's own, then the result: knowing the end colours the judgement. */
export function Replay({ thought }: { thought: Thought }): ReactElement | null {
  const [guess, setGuess] = useState<boolean | null>(null);
  const [isShown, setShown] = useState(false);
  const { results, problems, decision } = thought;
  if (!results.length) return null;
  const isSound = !problems.some(({ kind }) => FAULTS.has(kind));
  const lead = results.find(({ agent }) => agent === decision.agent) ?? results[0];
  return (
    <section
      aria-label={t('How it ended')}
      className="grid gap-2.5 rounded-xl border bg-background p-3 text-sm"
    >
      {!isShown ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 font-medium">
            {guess === null
              ? t('Would you have decided the same?')
              : t('Now see how it ended.')}
          </p>
          {guess === null && (
            <>
              <Button size="sm" variant="outline" onClick={() => setGuess(true)}>
                <ThumbsUp /> {t('Yes')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setGuess(false)}>
                <ThumbsDown /> {t('No')}
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant={guess === null ? 'ghost' : 'default'}
            onClick={() => setShown(true)}
          >
            <Eye /> {t('Show the result')}
          </Button>
        </div>
      ) : (
        <>
          <p className="font-medium">{verdictOf(isSound, lead.r)}</p>
          <ul className="grid gap-1">
            {results.map(({ agent, action, r }) => (
              <li key={agent} className="flex items-baseline justify-between gap-3">
                <span>
                  {agent === 'kept' ? t('Had it been kept') : agentName(agent)}:{' '}
                  {actionName(action)}
                </span>
                <b
                  className={cn(
                    'tabular-nums',
                    r !== null && r > 0 && 'text-up',
                    r !== null && r < 0 && 'text-down',
                  )}
                >
                  {r === null ? t('still open') : formatR(r)}
                </b>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
