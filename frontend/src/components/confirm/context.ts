import { createContext, useContext } from 'react';

export interface Question {
  title: string;
  text: string;
  yes: string;
  danger?: boolean;
  /** Must be typed before the button works, for the most serious choices. */
  word?: string;
}

export type Ask = (question: Question) => Promise<boolean>;

export const ConfirmContext = createContext<Ask>(() => Promise.resolve(false));

/** const confirm = useConfirm(); if (await confirm({ ... })) ... */
export const useConfirm = (): Ask => useContext(ConfirmContext);
