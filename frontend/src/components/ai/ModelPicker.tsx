import { ChevronsUpDown } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { useModelSearch } from '@/api/ai';
import type { AiConnection } from '@/api/types';
import type { Draft } from '@/components/forms/useDraft';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useDebounced } from '@/lib/useDebounced';

import type { ConnectionProps } from './ConnectionPanel';
import { isReady } from './connections';

const priceOf = (price: [number, number] | null): string =>
  price ? `$${formatNumber(price[0])} / $${formatNumber(price[1])}` : '';

interface SearchProps {
  draft: Draft;
  connection: AiConnection;
  onPick: (model: string) => void;
}

function Search({ draft, connection, onPick }: SearchProps): ReactElement {
  const [text, setText] = useState('');
  const found = useModelSearch(connection, draft.secrets, useDebounced(text));
  return (
    <Command shouldFilter={false}>
      <CommandInput
        placeholder={t('Search a model')}
        value={text}
        onValueChange={setText}
      />
      <CommandList className="max-h-80">
        {found.isLoading && (
          <div className="p-3">
            <Loading text={t('Asking the provider')} />
          </div>
        )}
        {found.error && (
          <div className="p-2">
            <Note tone="bad">{found.error.message}</Note>
          </div>
        )}
        {found.data?.length === 0 && (
          <p className="p-4 text-center text-sm text-muted-foreground">
            {t('Nothing found')}
          </p>
        )}
        <CommandGroup>
          {found.data?.map(({ id, name, price }) => (
            <CommandItem
              key={id}
              value={id}
              data-checked={id === connection.model}
              onSelect={() => onPick(id)}
            >
              <span className="grid min-w-0 flex-1">
                <span className="truncate">{name}</span>
                {name !== id && (
                  <small className="truncate text-muted-foreground">{id}</small>
                )}
              </span>
              <small className="shrink-0 text-muted-foreground">{priceOf(price)}</small>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

/** The models the provider offers right now, with their price per million tokens. */
export function ModelPicker(props: ConnectionProps): ReactElement {
  const { draft, provider, connection, onChange } = props;
  const [open, setOpen] = useState(false);
  const { model } = connection;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={!isReady(connection, provider, draft)}
          aria-label={t('Model: {name}', { name: model || t('none chosen') })}
          className="w-full justify-between font-normal"
        >
          <span className="min-w-0 truncate">{model || t('Choose a model')}</span>
          <ChevronsUpDown aria-hidden className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(28rem,92vw)] p-0">
        <Search
          draft={draft}
          connection={connection}
          onPick={(next) => {
            onChange({ model: next });
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
