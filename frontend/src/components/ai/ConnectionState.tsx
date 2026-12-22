import type { ReactElement } from 'react';

import type { AiHealth } from '@/api/types';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNumber, formatTime } from '@/lib/format';
import { t } from '@/lib/i18n';

interface Props {
  isReady: boolean;
  hasModel: boolean;
  health: AiHealth | undefined;
}

/** Whether this AI can answer, and when it is back if it cannot. */
export function ConnectionState({ isReady, hasModel, health }: Props): ReactElement {
  if (!isReady) return <StatusBadge tone="off" text={t('Not connected')} />;
  if (!hasModel) return <StatusBadge tone="warn" text={t('Choose a model')} />;
  if (health?.resting) {
    const until = formatTime(health.until);
    if (health.kind === 'limit') {
      return (
        <StatusBadge
          tone="warn"
          text={t('Limit used up until {time}', { time: until })}
        />
      );
    }
    if (health.kind === 'access') {
      return <StatusBadge tone="bad" text={t('Sign in again')} />;
    }
    return <StatusBadge tone="warn" text={t('Rests until {time}', { time: until })} />;
  }
  return <StatusBadge tone="good" text={t('Ready')} />;
}

/** What it did today, for people who watch their limits. */
export function Usage({ health }: { health: AiHealth | undefined }): ReactElement | null {
  if (!health?.answers) return null;
  return (
    <span className="text-xs text-muted-foreground">
      {t('{n} answers today, {seconds} s each', {
        n: health.answers,
        seconds: formatNumber(health.seconds ?? 0, 1),
      })}
    </span>
  );
}
