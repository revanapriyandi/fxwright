import { createContext, useContext } from 'react';

export interface TicketStart {
  symbol: string;
  side?: 1 | -1;
  /** A price chosen in the chart, for a waiting order. */
  price?: number;
}

export const TicketContext = createContext<(start: TicketStart) => void>(() => undefined);

/** Opens the order ticket for a market. */
export const useTicket = (): ((start: TicketStart) => void) => useContext(TicketContext);
