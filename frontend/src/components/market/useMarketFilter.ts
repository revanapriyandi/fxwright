import { useState } from 'react';

import { useMarkets } from '@/api/desk';
import { useWatch } from '@/api/live';
import type { Instrument } from '@/api/types';
import { useDebounced } from '@/lib/useDebounced';

const NONE: Instrument[] = [];

export interface MarketFilter {
  search: string;
  group: string;
  good: boolean;
}

/** The price list, narrowed down by the server, with live prices for what is shown. */
export function useMarketFilter() {
  const [filter, setFilter] = useState<MarketFilter>({
    search: '',
    group: '',
    good: false,
  });
  const { data, error } = useMarkets(useDebounced(filter));
  const shown = data?.markets ?? NONE;
  useWatch(shown.map(({ name }) => name));
  return {
    filter,
    setFilter,
    shown,
    error,
    isLoading: !data,
    groups: data?.groups ?? [],
    total: data?.total ?? 0,
  };
}
