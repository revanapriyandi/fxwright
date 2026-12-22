import { useMutation } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { type FormEvent, type ReactElement, useState } from 'react';

import { post } from '@/api/client';
import { ActionButton } from '@/components/ActionButton';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { Select } from '@/components/forms/Select';
import { TextInput } from '@/components/forms/TextInput';
import { Note } from '@/components/Note';
import { useStatus } from '@/components/status';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { TIMEFRAMES } from '@/lib/names';

export function AddPrices(): ReactElement {
  const { markets } = useStatus();
  const [symbol, setSymbol] = useState(markets[0].symbol);
  const [timeframe, setTimeframe] = useState(markets[0].timeframe);
  const [file, setFile] = useState<File | null>(null);
  const add = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error(t('Choose a file first.'));
      const query = new URLSearchParams({ symbol, timeframe });
      return post<{ count: number }>(`import?${query}`, file);
    },
  });
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    add.mutate();
  };
  return (
    <div className="grid content-start gap-4 p-3 text-sm">
      <form className="grid max-w-md gap-5" onSubmit={submit}>
        <FieldLayout label={t('Market')}>
          {(control) => (
            <Select
              options={markets.map((market) => [market.symbol, market.symbol])}
              value={symbol}
              onPick={setSymbol}
              {...control}
            />
          )}
        </FieldLayout>
        <FieldLayout label={t('Bar length')}>
          {(control) => (
            <Select
              options={TIMEFRAMES}
              value={timeframe}
              onPick={setTimeframe}
              {...control}
            />
          )}
        </FieldLayout>
        <FieldLayout
          label={t('CSV file')}
          error={add.error?.message}
          help={t(
            'The file needs the columns time, open, high, low and close, optionally spread, with times in UTC.',
          )}
        >
          {(control) => (
            <TextInput
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              {...control}
            />
          )}
        </FieldLayout>
        <ActionButton type="submit" className="justify-self-start" busy={add.isPending}>
          <Upload /> {t('Add the prices')}
        </ActionButton>
        {add.data && (
          <Note tone="good">
            {t('Added {n} bars. They count from the next round of learning.', {
              n: formatNumber(add.data.count, 0),
            })}
          </Note>
        )}
      </form>
    </div>
  );
}
