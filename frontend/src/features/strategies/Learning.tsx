import { GraduationCap } from 'lucide-react';
import type { ReactElement } from 'react';
import { toast } from 'sonner';

import { useBotAction } from '@/api/mutations';
import type { JobState, Status } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { Loading } from '@/components/Loading';
import { useJobState, useStatus } from '@/components/status';
import { formatMoment, formatTime } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

/** Learning happens inside the bot, or as a job of the interface while the bot is off. */
function learningSince({ bot, learning }: Status, job?: JobState): number | null {
  if (bot.running) return learning;
  return job?.running ? job.started : null;
}

function schedule({ bot, learned, relearn_hours }: Status): string {
  if (!learned) return t('Never learned yet.');
  if (!bot.running) return t('Last learned {when}.', { when: formatMoment(learned) });
  return t('Learns again {when}.', {
    when: formatMoment(learned + relearn_hours * 3600),
  });
}

export function Learning(): ReactElement {
  const status = useStatus();
  const job = useJobState('learn');
  const action = useBotAction();
  const since = learningSince(status, job);
  if (since) {
    const time = formatTime(since);
    return (
      <Loading
        text={t('Learning since {time}. Trading continues meanwhile.', { time })}
      />
    );
  }
  const learn = (): void =>
    action.mutate('learn', {
      onSuccess: () => toast.success(t('Learning starts in a moment')),
      onError: (error) => toast.error(error.message),
    });
  const hasFailed = job?.error && !status.bot.running;
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span className={hasFailed ? 'text-down' : undefined}>
        {hasFailed ? tx(job.error ?? '') : schedule(status)}
      </span>
      <ActionButton size="sm" variant="outline" busy={action.isPending} onClick={learn}>
        <GraduationCap /> {t('Learn now')}
      </ActionButton>
    </div>
  );
}
