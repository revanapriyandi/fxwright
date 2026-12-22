import { Check, RotateCw, MessageCircleQuestion } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { type InsightTopic, useInsight } from '@/api/ai';
import { useAgent } from '@/api/desk';
import { useDetail } from '@/components/detail/context';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { QuickConnect } from './QuickConnect';

export interface InsightAbout {
  topic: InsightTopic;
  /** What is on the screen. The AI judges from this and nothing else. */
  facts: unknown;
}

const MOODS = {
  good: ['good', t('Looks healthy')],
  warn: ['warn', t('Worth a look')],
  bad: ['bad', t('Needs attention')],
  neutral: ['off', t('Nothing special')],
} as const;

function Answer({ about }: { about: InsightAbout }): ReactElement {
  const { data, error, isFetching, again } = useInsight(about);
  if (isFetching) return <Loading text={t('The AI is thinking')} />;
  if (error) return <Note tone="bad">{error.message}</Note>;
  if (!data) return <></>;
  const [tone, mood] = MOODS[data.mood];
  return (
    <div className="grid gap-3 text-sm leading-relaxed">
      <div className="flex items-center gap-2">
        <StatusBadge tone={tone} text={mood} />
        <Button
          size="icon-xs"
          variant="ghost"
          className="ml-auto"
          aria-label={t('Ask again')}
          onClick={again}
        >
          <RotateCw />
        </Button>
      </div>
      <p className="font-medium">{data.gist}</p>
      {data.points.length > 0 && (
        <ul className="grid list-disc gap-1.5 pl-5 text-muted-foreground marker:text-primary">
          {data.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}
      {data.next.map((step) => (
        <p key={step} className="flex gap-2">
          <Check aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />{' '}
          {step}
        </p>
      ))}
    </div>
  );
}

/** Lets the AI explain what is on the screen, once somebody asks for it. */
export function Insight({
  about,
  isOpen,
}: {
  about: InsightAbout;
  isOpen?: boolean;
}): ReactElement {
  const [asked, setAsked] = useState(Boolean(isOpen));
  const { data: agent } = useAgent(true);
  const show = useDetail();
  if (!asked) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="justify-self-start"
        onClick={() => setAsked(true)}
      >
        <MessageCircleQuestion /> {t('Explain')}
      </Button>
    );
  }
  return (
    <section
      aria-label={t('Explained by the AI')}
      aria-live="polite"
      className="grid gap-3 rounded-xl border border-primary/40 bg-card p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <MessageCircleQuestion aria-hidden className="size-4 text-primary" />{' '}
        {t('Explained by the AI')}
      </h3>
      {agent && !agent.ready ? (
        <QuickConnect onLeave={() => show(null)} />
      ) : (
        agent && <Answer about={about} />
      )}
    </section>
  );
}
