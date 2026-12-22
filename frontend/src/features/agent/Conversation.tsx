import { AlarmClock, CircleAlert } from 'lucide-react';
import { Prose } from '@/components/Prose';
import { type ReactElement, useEffect, useRef } from 'react';

import type { AgentState, AgentStep } from '@/api/types';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { formatTime } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

import { Proposal } from './Proposal';
import { describeStep } from './steps';

type Item = AgentState['items'][number];

function Step({ step }: { step: AgentStep }): ReactElement {
  const [Icon, text] = describeStep(step);
  const hasFailed = step.state === 'failed';
  return (
    <p className="flex items-center gap-2 text-xs text-muted-foreground">
      {hasFailed ? (
        <CircleAlert aria-hidden className="size-3.5 shrink-0 text-down" />
      ) : (
        <Icon aria-hidden className="size-3.5 shrink-0" />
      )}
      {text}
      {hasFailed && step.text && `: ${tx(step.text)}`}
    </p>
  );
}

function Entry({
  item,
  onAnswer,
}: {
  item: Item;
  onAnswer: (id: string, yes: boolean) => void;
}): ReactElement {
  if (item.kind === 'user') {
    return (
      <p className="max-w-[85%] justify-self-end rounded-2xl rounded-br-sm bg-primary/20 px-3 py-2 text-sm wrap-anywhere whitespace-pre-line">
        {item.text}
      </p>
    );
  }
  if (item.kind === 'wake') {
    return (
      <p className="flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
        <AlarmClock aria-hidden className="size-3.5 shrink-0" />
        {t('Woke up at {time}', { time: formatTime(item.time) })}
        {item.text && `: ${tx(item.text)}`}
      </p>
    );
  }
  if (item.kind === 'text') return <Prose text={item.text} />;
  if (item.kind === 'error') return <Note tone="bad">{tx(item.text)}</Note>;
  if (item.kind === 'act') return <Proposal step={item} onAnswer={onAnswer} />;
  return <Step step={item as AgentStep} />;
}

/** The work of the agent, with every step it takes in between. */
export function Conversation({
  state,
  onAnswer,
}: {
  state: AgentState;
  onAnswer: (id: string, yes: boolean) => void;
}): ReactElement {
  const end = useRef<HTMLDivElement>(null);
  const { items, busy } = state;
  const isWaiting = items.some((item) => 'state' in item && item.state === 'waiting');
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a clean-up function.
    end.current?.scrollIntoView({ block: 'end' });
  }, [items.length, isWaiting]);
  return (
    <div
      role="log"
      aria-label={t('Conversation')}
      className="grid content-start gap-3 p-3"
    >
      {items.map((item, i) => (
        <Entry key={item.id ?? `${item.time}-${i}`} item={item} onAnswer={onAnswer} />
      ))}
      {busy && !isWaiting && <Loading text={t('Thinking')} />}
      <div ref={end} />
    </div>
  );
}
