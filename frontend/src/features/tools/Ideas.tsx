import { useQueryClient } from '@tanstack/react-query';
import { FlaskConical, TestTubeDiagonal } from 'lucide-react';
import type { ReactElement } from 'react';

import { useIdeas } from '@/api/lab';
import { useJob } from '@/api/mutations';
import { ActionButton } from '@/components/ActionButton';
import { Scroll } from '@/components/desk/Scroll';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { Nothing } from '@/components/Nothing';
import { useJobState } from '@/components/status';
import { tx, t } from '@/lib/i18n';

import { IdeaCard } from './IdeaCard';

/** The AI writes ideas down, years of prices judge them, and nothing is forgotten. */
export function Ideas(): ReactElement {
  const queries = useQueryClient();
  const ideas = useIdeas();
  const job = useJob('research');
  const last = useJobState('research'); // it may have been started before this page was opened
  const isRunning = job.isPending || Boolean(last?.running);
  const start = (options: { rule?: string }): void =>
    job.mutate(options, {
      onSettled: () => queries.invalidateQueries({ queryKey: ['research'] }),
    });
  return (
    <Scroll>
      <div className="grid gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton busy={isRunning} onClick={() => start({})}>
            <FlaskConical /> {t('Let the AI propose one and test it')}
          </ActionButton>
          <HelpTip
            about={t('Ideas')}
            text={t(
              'The AI has to say who pays for the profit, and writes the rule down before any price is looked at. Then it is tested once, with real costs. Every test counts and makes the next proof harder, so more is not better. Nothing here is traded.',
            )}
          />
        </div>
        {isRunning && (
          <Loading
            text={t('The AI writes an idea down, then years of prices judge it.')}
          />
        )}
        {job.error && <Note tone="bad">{tx(job.error.message)}</Note>}
        <Loaded query={ideas}>
          {({ ideas: rows }) =>
            rows.length === 0 ? (
              <Nothing Icon={FlaskConical} title={t('No idea was tested yet')}>
                {t(
                  'Most ideas fail, and that is worth knowing before money is on the table.',
                )}
              </Nothing>
            ) : (
              <div className="grid gap-1">
                <p className="px-1 text-muted-foreground">
                  {t('{n} tested, {passed} passed', {
                    n: rows.length,
                    passed: rows.filter((idea) => idea.passed).length,
                  })}
                </p>
                <ul>
                  {rows.map((idea) => (
                    <IdeaCard key={`${idea.time}-${idea.rule}`} idea={idea}>
                      {idea.can_look_again && (
                        <ActionButton
                          variant="outline"
                          className="justify-self-start"
                          busy={isRunning}
                          onClick={() => start({ rule: idea.rule })}
                        >
                          <TestTubeDiagonal />
                          {t('Test it on the days since, only once')}
                        </ActionButton>
                      )}
                    </IdeaCard>
                  ))}
                </ul>
              </div>
            )
          }
        </Loaded>
      </div>
    </Scroll>
  );
}
