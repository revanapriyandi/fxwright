import { type ReactElement, useState } from 'react';

import { useQuote } from '@/api/live';
import type { CandleSet, OrderDraft } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { digitsOf } from '@/components/charts/price/options';
import { Choice } from '@/components/Choice';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { NumberInput } from '@/components/forms/NumberInput';
import { Note } from '@/components/Note';
import { t } from '@/lib/i18n';

import type { TicketStart } from './context';
import { firstDraft, withStops } from './draft';
import { RiskLine } from './RiskLine';
import { SideButtons } from './SideButtons';
import { useSend } from './useSend';

const KINDS = [
  ['market', t('Now')],
  ['limit', t('Limit')],
  ['stop', t('Stop order')],
] as const;

type Figure = 'volume' | 'price' | 'sl' | 'tp';

interface Props {
  start: TicketStart;
  candles: CandleSet;
  onDone: () => void;
}

export function TicketForm({ start, candles, onDone }: Props): ReactElement {
  const quote = useQuote(start.symbol);
  const { spec, close } = candles;
  const now = quote?.bid ?? close[close.length - 1];
  const [draft, setDraft] = useState(() => firstDraft(start, candles, now));
  const { check, error, isSending, send } = useSend(draft, onDone);
  const change = (next: Partial<OrderDraft>): void => setDraft({ ...draft, ...next });
  const { side, volume, kind } = draft;
  const figures: [Figure, string][] = [
    ['volume', t('Lot')],
    ...(kind === 'market' ? [] : [['price', t('Price')] as [Figure, string]]),
    ['sl', t('Stop loss')],
    ['tp', t('Target')],
  ];
  return (
    <div className="grid gap-4">
      <SideButtons
        side={side}
        quote={quote}
        digits={digitsOf(spec)}
        onPick={(next) => setDraft(withStops({ ...draft, side: next }, candles, now))}
      />
      <Choice
        label={t('Kind of order')}
        options={KINDS}
        value={kind}
        onPick={(next) => change({ kind: next, price: draft.price || now })}
      />
      <div className="grid grid-cols-2 gap-3">
        {figures.map(([key, label]) => (
          <FieldLayout key={key} label={label}>
            {(control) => (
              <NumberInput
                min={0}
                value={draft[key]}
                onNumber={(value) => change({ [key]: value })}
                {...control}
              />
            )}
          </FieldLayout>
        ))}
      </div>
      {check && <RiskLine check={check} />}
      {error && <Note tone="bad">{error.message}</Note>}
      <ActionButton
        busy={isSending}
        disabled={!check}
        variant={side > 0 ? 'default' : 'destructive'}
        onClick={() => void send()}
      >
        {side > 0
          ? t('Buy {volume} lot', { volume })
          : t('Sell {volume} lot', { volume })}
      </ActionButton>
    </div>
  );
}
