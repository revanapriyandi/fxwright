// Quotes straight from the broker, several times a second. One stream serves the whole page.
import { useEffect, useSyncExternalStore } from 'react';

export interface Quote {
  bid: number;
  ask: number;
  /** 1 after a rise, -1 after a fall. */
  move: number;
}

export interface Funds {
  equity: number;
  balance: number;
  /** Running result by ticket. */
  profits: Record<string, number>;
}

interface Message {
  quotes?: Record<string, [bid: number, ask: number]>;
  funds?: Funds | null;
  error?: string;
  flow?: { ping: number | null; read: number } | null;
  /** When the server sent it, in milliseconds. */
  at?: number;
}

/** How long a price needs from the broker to this screen, in milliseconds. */
export interface Flow {
  total: number;
  ping: number | null;
  read: number;
  send: number;
}

const SETTLE_MS = 80; // panels that open together ask for one new stream, not for many

const quotes = new Map<string, Quote>();
const wanted = new Map<string, number>();
const listeners = new Set<() => void>();
let funds: Funds | null = null;
let problem: string | null = null;
let flow: Flow | null = null;
let clockGap = Infinity;
let stream: EventSource | null = null;
let open = '';
let timer = 0;

/** Another device may have another clock, so only the change of the gap is trusted there. */
function measure({ flow: parts, at }: Message): void {
  if (!parts || !at) return;
  const gap = Date.now() - at;
  clockGap = Math.min(clockGap, gap);
  const isSameClock = clockGap >= 0 && clockGap < 1000;
  const send = isSameClock ? gap : gap - clockGap;
  const { ping, read } = parts;
  flow = { ping, read, send, total: (ping ?? 0) + read + send };
}

function receive({ data }: MessageEvent<string>): void {
  const message = JSON.parse(data) as Message;
  problem = message.error ?? null;
  measure(message);
  for (const [symbol, [bid, ask]] of Object.entries(message.quotes ?? {})) {
    const old = quotes.get(symbol);
    if (old?.bid === bid && old.ask === ask) continue;
    quotes.set(symbol, {
      bid,
      ask,
      move: old ? Math.sign(bid - old.bid) || old.move : 0,
    });
  }
  if (message.funds && JSON.stringify(message.funds) !== JSON.stringify(funds)) {
    funds = message.funds;
  }
  listeners.forEach((tell) => tell());
}

function connect(): void {
  const symbols = [...wanted.keys()].toSorted().join(',');
  if (symbols === open && stream) return;
  stream?.close();
  open = symbols;
  stream = new EventSource(`/api/live?symbols=${encodeURIComponent(symbols)}`);
  stream.onmessage = receive;
}

function want(symbol: string, change: 1 | -1): void {
  const count = (wanted.get(symbol) ?? 0) + change;
  if (count > 0) wanted.set(symbol, count);
  else wanted.delete(symbol);
  window.clearTimeout(timer);
  timer = window.setTimeout(connect, SETTLE_MS);
}

const subscribe = (tell: () => void): (() => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

/** Ask for live prices while the component is on the screen. */
export function useWatch(symbols: string[]): void {
  const key = symbols.join(',');
  useEffect(() => {
    const list = key ? key.split(',') : [];
    list.forEach((symbol) => want(symbol, 1));
    return () => list.forEach((symbol) => want(symbol, -1));
  }, [key]);
}

/** The latest price of one market. Renders again only when it changes. */
export function useQuote(symbol: string): Quote | undefined {
  useWatch([symbol]);
  return useSyncExternalStore(subscribe, () => quotes.get(symbol));
}

/** Without asking for the market, for rows of a list that asks for all of them. */
export const useKnownQuote = (symbol: string): Quote | undefined =>
  useSyncExternalStore(subscribe, () => quotes.get(symbol));

/** Equity and running results. Null in practice mode, where only the bot knows them. */
export const useFunds = (): Funds | null => useSyncExternalStore(subscribe, () => funds);
export const useFlow = (): Flow | null => useSyncExternalStore(subscribe, () => flow);
export const useLiveProblem = (): string | null =>
  useSyncExternalStore(subscribe, () => problem);
