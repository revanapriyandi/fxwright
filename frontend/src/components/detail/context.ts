import { createContext, type ReactNode, useContext } from 'react';

import type { InsightAbout } from '@/components/ai/Insight';

export interface Detail {
  title: string;
  /** Under the title: when, where, by whom. */
  about?: string;
  body: ReactNode;
  /** Offers an explanation by the AI below it. */
  ai?: InsightAbout;
}

export const DetailContext = createContext<(detail: Detail | null) => void>(
  () => undefined,
);

/** Shows everything about one thing in a window. Null closes it. */
export const useDetail = (): ((detail: Detail | null) => void) =>
  useContext(DetailContext);
