import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { toast } from 'sonner';

import { post, restartBot } from '@/api/client';
import { useMarkets } from '@/api/desk';
import { useSettings } from '@/api/queries';
import { ActionButton } from '@/components/ActionButton';
import { useStatus } from '@/components/status';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/lib/i18n';

import { MarketSearch } from './MarketSearch';

/** Gives the bot one more market, with the settings of its first one. */
function useAdd(onDone: () => void) {
  const queries = useQueryClient();
  const { data: settings } = useSettings();
  const { bot } = useStatus();
  return useMutation({
    mutationFn: async (symbol: string) => {
      if (!settings) return;
      const { values } = settings;
      const markets = [...values.markets, { ...values.markets[0], symbol }];
      await post('settings', { config: { ...values, markets } });
      // The bot reads its settings once, when it starts.
      if (bot.running) await restartBot();
    },
    onSuccess: () => {
      onDone();
      toast.success(
        bot.running
          ? t('Added. The AI learns this market now, which takes a few minutes.')
          : t('Added. The AI learns this market once you start it.'),
      );
      void queries.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });
}

/** Every signal needs a market the bot has studied, so this is where more signals come from. */
export function AddMarket(): ReactElement {
  const [open, setOpen] = useState(false);
  const { markets } = useStatus();
  const suitable = useMarkets({ good: true, limit: 12 });
  const mine = markets.map(({ symbol }) => symbol);
  const add = useAdd(() => setOpen(false));
  const first = (suitable.data?.markets ?? [])
    .map(({ name }) => name)
    .filter((name) => !mine.includes(name));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ActionButton variant="outline" size="sm" className="w-full" busy={add.isPending}>
          <Plus /> {t('Add a market')}
        </ActionButton>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(30rem,92vw)] p-0">
        <MarketSearch
          chosen=""
          first={first.slice(0, 6)}
          heading={t('Suits your account')}
          onPick={(symbol) => !mine.includes(symbol) && add.mutate(symbol)}
        />
      </PopoverContent>
    </Popover>
  );
}
