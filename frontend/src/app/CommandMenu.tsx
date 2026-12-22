import { CandlestickChart, Search } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useNavigate } from 'react-router';

import { useShortcuts } from '@/components/shortcuts/registry';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { t } from '@/lib/i18n';

import { PAGES } from './pages';

/** Jump to a page or a market from the keyboard. */
export function CommandMenu(): ReactElement {
  const [open, setOpen] = useState(false);
  const { markets } = useStatus();
  const navigate = useNavigate();
  useShortcuts([
    {
      group: t('General'),
      keys: 'Ctrl K',
      text: t('Search'),
      run: () => setOpen(true),
    },
  ]);
  const go = (path: string): void => {
    setOpen(false);
    void navigate(path);
  };
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('Search, Ctrl K')}
        onClick={() => setOpen(true)}
      >
        <Search />
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t('Search')}
        description={t('Go to a page or a market')}
      >
        <Command>
          <CommandInput placeholder={t('Go to a page or a market')} />
          <CommandList>
            <CommandEmpty>{t('Nothing found')}</CommandEmpty>
            <CommandGroup heading={t('Markets')}>
              {markets.map(({ symbol }) => (
                <CommandItem
                  key={symbol}
                  onSelect={() => go(`/market/${encodeURIComponent(symbol)}`)}
                >
                  <CandlestickChart aria-hidden />
                  {symbol}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading={t('Pages')}>
              {PAGES.map(({ path, name, Icon }) => (
                <CommandItem key={path} onSelect={() => go(`/${path}`)}>
                  <Icon aria-hidden />
                  {name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
