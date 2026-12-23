import { ChevronLeft, ChevronRight, Network, ScanSearch } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { toast } from 'sonner';

import { useMeasure, useThought, useThoughts } from '@/api/team';
import type { Thought, ThoughtRow } from '@/api/types/thought';
import { ActionButton } from '@/components/ActionButton';
import { Choice } from '@/components/Choice';
import { Scroll } from '@/components/desk/Scroll';
import { Select } from '@/components/forms/Select';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { Note } from '@/components/Note';
import { Nothing } from '@/components/Nothing';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { actionName, agentName } from '@/components/team/look';
import { Button } from '@/components/ui/button';
import { formatMoment } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

import { BubbleMap } from './BubbleMap';
import { EvidenceList } from './EvidenceList';
import { NodeDetail } from './NodeDetail';
import { Replay } from './Replay';

const isPhone = (): boolean => window.matchMedia('(max-width: 640px)').matches;

/** Earlier and later decisions, step by step. */
function Travel({
  rows,
  index,
  onGo,
}: {
  rows: ThoughtRow[];
  index: number;
  onGo: (index: number) => void;
}): ReactElement {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 sm:max-w-md">
      <Button
        size="icon-sm"
        variant="outline"
        disabled={index >= rows.length - 1}
        aria-label={t('Earlier decision')}
        onClick={() => onGo(index + 1)}
      >
        <ChevronLeft />
      </Button>
      <Select
        size="sm"
        aria-label={t('Decision')}
        options={rows.map(({ id, symbol, time, action }) => [
          String(id),
          `${formatMoment(time)} ${symbol}: ${actionName(action)}`,
        ])}
        value={String(rows[index].id)}
        onPick={(id) => onGo(rows.findIndex((row) => String(row.id) === id))}
      />
      <Button
        size="icon-sm"
        variant="outline"
        disabled={index <= 0}
        aria-label={t('Later decision')}
        onClick={() => onGo(index - 1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

function Measure({ thought }: { thought: Thought }): ReactElement {
  const { id, influence, measuring, influence_problem } = thought;
  const measure = useMeasure(id);
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span>
        {influence
          ? t('Size: how often the answer changed without this evidence.')
          : t('All the same size: the influence was not measured yet.')}
      </span>
      <HelpTip
        about={t('Measured influence')}
        text={t(
          'The AI is asked again while one part of the evidence is hidden, about ten times in all. What it says about its own reasons would not be a measurement.',
        )}
      />
      <ActionButton
        size="sm"
        variant="outline"
        busy={measuring || measure.isPending}
        onClick={() =>
          measure.mutate(undefined, { onError: ({ message }) => toast.error(message) })
        }
      >
        <ScanSearch /> {influence ? t('Measure again') : t('Measure influence')}
      </ActionButton>
      {influence_problem && !measuring && <span>{tx(influence_problem)}</span>}
    </div>
  );
}

function Study({ thought, view }: { thought: Thought; view: string }): ReactElement {
  const [picked, setPicked] = useState<string | null>(null);
  const node = thought.nodes.find(({ id }) => id === picked);
  const general = thought.problems.filter(
    ({ about }) => !thought.nodes.some(({ id }) => id === about),
  );
  const { decision, outcome } = thought;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-start gap-2 text-sm">
        <OutcomeBadge value={outcome} />
        <p className="min-w-0 flex-1 leading-relaxed">
          <b>{agentName(decision.agent)}:</b> {actionName(decision.action)}.{' '}
          {tx(decision.reason)}
        </p>
      </div>
      {general.map(({ kind, text }) => (
        <Note key={text} tone={kind === 'conflict' ? 'info' : 'warn'}>
          {tx(text)}
        </Note>
      ))}
      {view === 'map' ? (
        <BubbleMap thought={thought} picked={picked} onPick={setPicked} />
      ) : (
        <EvidenceList thought={thought} picked={picked} onPick={setPicked} />
      )}
      {node && <NodeDetail node={node} thought={thought} />}
      <Measure thought={thought} />
      <Replay thought={thought} />
    </div>
  );
}

/** How a decision came about, now and for every earlier one. */
export function MapPanel(): ReactElement {
  const rows = useThoughts();
  const [chosen, setChosen] = useState<number | null>(null);
  const [view, setView] = useState<'map' | 'list'>(() => (isPhone() ? 'list' : 'map'));
  const all = rows.data ?? [];
  const index = Math.max(
    all.findIndex(({ id }) => id === chosen),
    0,
  );
  const thought = useThought(all.at(index)?.id ?? null);
  if (rows.data && !all.length) {
    return (
      <Nothing Icon={Network} title={t('No decision to take apart yet')}>
        {t('The first one appears here as soon as the agents have answered.')}
      </Nothing>
    );
  }
  return (
    <Scroll className="grid content-start gap-3">
      {all.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Travel rows={all} index={index} onGo={(to) => setChosen(all[to].id)} />
          <Choice
            label={t('View')}
            options={[
              ['map', t('Map')],
              ['list', t('List')],
            ]}
            value={view}
            onPick={setView}
          />
        </div>
      )}
      <Loaded query={thought} size="h-72">
        {(data) => <Study key={data.id} thought={data} view={view} />}
      </Loaded>
    </Scroll>
  );
}
