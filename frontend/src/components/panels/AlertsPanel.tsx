import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, BellPlus, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactElement, useState } from 'react';

import { post } from '@/api/client';
import { useQuote } from '@/api/live';
import { useAlerts } from '@/api/desk';
import { PanelBar, PanelBody } from '@/components/desk/PanelBar';
import type { Alert } from '@/api/types';
import { useAlertAdder } from '@/components/account/useAlertAdder';
import { NumberInput } from '@/components/forms/NumberInput';
import { TextInput } from '@/components/forms/TextInput';
import { Loaded } from '@/components/Loaded';
import { activeChart } from '@/components/market/active';
import { LivePrice } from '@/components/market/LivePrice';
import { MarketPicker } from '@/components/market/MarketPicker';
import { Nothing } from '@/components/Nothing';
import { useStatus } from '@/components/status';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { Button } from '@/components/ui/button';
import { formatMoment, formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';

const COLUMNS: Column<Alert>[] = [
  { title: t('Market'), cell: ({ symbol }) => <b>{symbol}</b>, sortBy: (x) => x.symbol },
  {
    title: t('When the price'),
    cell: ({ side, price }) =>
      side > 0
        ? t('rises to {price}', { price: formatPrice(price) })
        : t('falls to {price}', { price: formatPrice(price) }),
  },
  { title: t('Now'), numeric: true, cell: ({ symbol }) => <LivePrice symbol={symbol} /> },
  { title: t('Note'), wide: true, cell: ({ note }) => note },
  {
    title: t('State'),
    cell: ({ fired }) =>
      fired ? t('reached {time}', { time: formatMoment(fired) }) : t('waiting'),
    sortBy: (x) => x.fired,
  },
];

function Add(): ReactElement {
  const { markets } = useStatus();
  const [symbol, setSymbol] = useState(activeChart.get().symbol || markets[0].symbol);
  const quote = useQuote(symbol);
  const [price, setPrice] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const add = useAlertAdder();
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (price) add({ symbol, price, note });
    setPrice(null);
    setNote('');
  };
  return (
    <PanelBar as="form" onSubmit={submit}>
      <MarketPicker symbol={symbol} onPick={setSymbol} />
      <span className="w-32">
        <NumberInput
          key={symbol}
          aria-label={t('Price')}
          placeholder={formatPrice(quote?.bid)}
          className="h-7 text-xs"
          value={price}
          onNumber={setPrice}
        />
      </span>
      <span className="w-48">
        <TextInput
          aria-label={t('Note')}
          placeholder={t('Note')}
          className="h-7 text-xs"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </span>
      <Button type="submit" size="xs" disabled={!price}>
        <BellPlus /> {t('Set an alert')}
      </Button>
    </PanelBar>
  );
}

/** Tells you when a price is reached: here, and on Telegram when it is set up. */
export function AlertsPanel(): ReactElement {
  const alerts = useAlerts();
  const queries = useQueryClient();
  const remove = useMutation({
    mutationFn: (id: string) => post<Alert[]>('alerts/remove', { id }),
    onSuccess: (all) => queries.setQueryData(['alerts'], all),
  });
  return (
    <PanelBody bar={<Add />}>
      <Loaded query={alerts}>
        {(all) =>
          all.length ? (
            <DataTable
              caption={t('Alerts')}
              columns={COLUMNS}
              rows={all}
              rowKey={({ id }) => id}
              mark={({ fired }) => (fired ? { tone: 'info', text: t('Reached') } : null)}
              rowMenu={({ id }) => [
                {
                  text: t('Remove this alert'),
                  Icon: Trash2,
                  run: () => remove.mutate(id),
                },
              ]}
            />
          ) : (
            <Nothing Icon={Bell} title={t('No alerts yet')}>
              {t('Set one here, or with a right click on a price in the chart.')}
            </Nothing>
          )
        }
      </Loaded>
    </PanelBody>
  );
}
