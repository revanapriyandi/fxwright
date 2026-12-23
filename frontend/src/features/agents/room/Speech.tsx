import type { ReactElement, Ref } from 'react';

import { agentName, ROLES } from '@/components/team/look';
import { t, tx } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import type { Seated } from './scenery';

const Dots = (): ReactElement => (
  <span aria-hidden className="flex gap-1 py-1">
    {[0, 150, 300].map((delay) => (
      <span
        key={delay}
        className="size-1.5 animate-bounce rounded-full bg-primary motion-reduce:animate-none"
        style={{ animationDelay: `${delay}ms` }}
      />
    ))}
  </span>
);

interface BubbleProps {
  text: string;
  isWorking: boolean;
  hasFailed: boolean;
}

const Bubble = ({ text, isWorking, hasFailed }: BubbleProps): ReactElement | null =>
  isWorking || text ? (
    <div
      className={cn(
        'translate-x-[var(--shift)] animate-in rounded-xl border bg-popover px-3 py-2 text-xs leading-relaxed shadow-lg duration-200 fade-in zoom-in-95',
        hasFailed && 'border-warn/60',
      )}
    >
      {isWorking ? <Dots /> : <p className="line-clamp-4 max-w-56 text-pretty">{text}</p>}
    </div>
  ) : null;

interface Props {
  ref: Ref<HTMLDivElement>;
  step: Seated;
  isSpeaking: boolean;
  onPick: () => void;
}

/** Name and words of one agent. The room moves it along with the head it belongs to. */
export function Speech({ ref, step, isSpeaking, onPick }: Props): ReactElement {
  const { Icon, name: role } = ROLES[step.role];
  const isWorking = step.isReplying || step.state === 'working';
  const hasFailed = step.state === 'failed' && !step.isTalk;
  const isLit = isWorking || isSpeaking;
  const text = step.text.split('; ').map(tx).join('; ');
  return (
    <div
      ref={ref}
      className={cn(
        'pointer-events-none invisible absolute top-0 left-0 grid w-max justify-items-center gap-1.5',
        isSpeaking && 'z-10',
      )}
    >
      <Bubble text={isSpeaking ? text : ''} isWorking={isWorking} hasFailed={hasFailed} />
      <button
        type="button"
        aria-pressed={isSpeaking}
        aria-label={`${agentName(step.name)}, ${role}. ${text || t('Has not spoken yet')}`}
        onClick={onPick}
        className={cn(
          'pointer-events-auto flex items-center gap-1.5 rounded-full border bg-popover/85 px-2.5 py-1 text-xs font-medium outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring',
          isLit && 'border-primary',
          hasFailed && 'border-warn text-warn',
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        <span className={cn(!isLit && 'hidden @2xl:inline')}>{agentName(step.name)}</span>
      </button>
      {step.duty && !isLit && (
        <span className="hidden max-w-40 truncate rounded bg-background/70 px-1.5 text-[11px] text-muted-foreground tabular-nums @2xl:inline">
          {tx(step.duty)}
        </span>
      )}
    </div>
  );
}
