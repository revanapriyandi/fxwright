import type { LucideIcon } from 'lucide-react';

export interface MenuItem {
  text: string;
  Icon?: LucideIcon;
  run: () => void;
  /** Makes it a switch that shows whether it is on. */
  checked?: boolean;
  disabled?: boolean;
}

/** A menu in plain data, so a right click and a button can offer the same one. */
export type Menu = (MenuItem | 'line')[];
