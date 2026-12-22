import { motion } from 'motion/react';
import type { ReactElement } from 'react';

interface Props {
  left: number;
  right: number;
  leftText: string;
  rightText: string;
}

/** Two amounts that make up a whole, such as wins against losses. */
export function SplitBar({ left, right, leftText, rightText }: Props): ReactElement {
  const share = (left / (left + right || 1)) * 100;
  return (
    <div className="grid gap-1.5 text-xs text-muted-foreground">
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
        <motion.span
          className="bg-up"
          initial={{ width: 0 }}
          animate={{ width: `${share}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
        {right > 0 && <span className="flex-1 bg-down" />}
      </div>
      <div className="flex justify-between gap-2">
        <span>{leftText}</span>
        <span className="text-right">{rightText}</span>
      </div>
    </div>
  );
}
