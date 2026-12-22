import { createContext, useContext } from 'react';

import type { Found } from '@/components/install/values';

interface Connection {
  /** Show the window that finds and connects MetaTrader 5. */
  open: () => void;
  /** An account the owner wants to set up by hand, step by step. */
  chosen: Found | null;
}

export const ConnectContext = createContext<Connection>({
  open: () => undefined,
  chosen: null,
});
export const useConnect = (): Connection => useContext(ConnectContext);
