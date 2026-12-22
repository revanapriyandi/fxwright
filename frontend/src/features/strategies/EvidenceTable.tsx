import { Check, X } from 'lucide-react';
import { type ReactElement, useMemo } from 'react';

import type { Gate, GateName, Model } from '@/api/types';
import { Sparkline } from '@/components/charts/Sparkline';
import { useDetail } from '@/components/detail/context';
import { StatusBadge } from '@/components/StatusBadge';
import { useStatus } from '@/components/status';
import { DataTable } from '@/components/table/DataTable';
import type { Column, Mark } from '@/components/table/types';
import { t } from '@/lib/i18n';
import { strategyColor, strategyLabel } from '@/lib/names';
import { cn } from '@/lib/utils';

import { useMarketModels } from './context';
import { DEMANDS } from './demandTexts';
import { StrategyDetail } from './StrategyDetail';

const NAMES = Object.keys(DEMANDS) as GateName[];
const gateOf = (model: Model, id: GateName): Gate | undefined =>
  model.gate.find((gate) => gate.id === id);

function Answer({ gate }: { gate: Gate }): ReactElement {
  const Mark = gate.ok ? Check : X;
  return (
    <span className="inline-flex items-center gap-1.5">
      {DEMANDS[gate.id].show(gate.value)}
      <Mark
        aria-label={gate.ok ? t('met') : t('not met')}
        strokeWidth={2.5}
        className={cn('size-3.5', gate.ok ? 'text-up' : 'text-down')}
      />
    </span>
  );
}

function Verdict({ model, paused }: { model: Model; paused: boolean }): ReactElement {
  if (paused) return <StatusBadge tone="warn" text={t('Paused after poor results')} />;
  if (model.qualified) return <StatusBadge tone="good" text={t('Proven')} />;
  const met = model.gate.filter((gate) => gate.ok).length;
  const text = t('{n} of {all} met', { n: met, all: model.gate.length });
  return <StatusBadge tone="off" text={text} />;
}

function demandColumn(id: GateName): Column<Model> {
  const { name, why } = DEMANDS[id];
  return {
    title: name,
    help: why,
    numeric: true,
    cell: (model) => {
      const gate = gateOf(model, id);
      return gate ? <Answer gate={gate} /> : '–';
    },
    sortBy: (model) => gateOf(model, id)?.value ?? null,
  };
}

/** The one closest to proving itself is pointed out, as long as none has. */
function pointer(models: Model[]): (model: Model) => Mark | null {
  const met = (model: Model): number => model.gate.filter((gate) => gate.ok).length;
  const most = Math.max(...models.map(met));
  return (model) => {
    if (model.qualified) return { tone: 'good', text: t('Proven') };
    const isClosest = met(model) === most && most > 0;
    return isClosest ? { tone: 'info', text: t('Closest to proving itself.') } : null;
  };
}

/** Every strategy against the five demands. A click on a row explains them. */
export function EvidenceTable(): ReactElement {
  const models = useMarketModels();
  const { suspended } = useStatus();
  const show = useDetail();
  const columns = useMemo((): Column<Model>[] => {
    const isPaused = ({ symbol, strategy }: Model): boolean =>
      suspended.some(([s, name]) => s === symbol && name === strategy);
    return [
      {
        title: t('Strategy'),
        cell: ({ strategy }) => <b>{strategyLabel(strategy).name}</b>,
        sortBy: ({ strategy }) => strategyLabel(strategy).name,
      },
      {
        title: t('Verdict'),
        cell: (model) => <Verdict model={model} paused={isPaused(model)} />,
        sortBy: (model) => model.gate.filter((gate) => gate.ok).length,
      },
      {
        title: t('Course'),
        cell: ({ strategy, curve }) => (
          <Sparkline
            values={[0, ...curve.map(([, total]) => total)]}
            color={strategyColor(strategy, 0)}
            className="h-5 w-32"
          />
        ),
      },
      ...NAMES.map(demandColumn),
    ];
  }, [suspended]);
  const markOf = pointer(models);
  return (
    <DataTable
      caption={t('Evidence')}
      columns={columns}
      rows={models}
      rowKey={({ strategy }) => strategy}
      mark={markOf}
      onOpen={(model) =>
        show({
          title: strategyLabel(model.strategy).name,
          about: strategyLabel(model.strategy).text,
          body: <StrategyDetail model={model} />,
        })
      }
    />
  );
}
