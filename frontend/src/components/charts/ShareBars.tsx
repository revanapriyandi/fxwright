import { motion } from 'motion/react';
import type { ReactElement } from 'react';

export interface Share {
  name: string;
  value: number;
  text: string;
}

/** Horizontal bars with the value written next to each. */
export function ShareBars({ items }: { items: Share[] }): ReactElement {
  const most = Math.max(...items.map((item) => item.value));
  return (
    <dl className="grid gap-3 text-sm">
      {items.map(({ name, value, text }) => (
        <div
          key={name}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-4"
        >
          <dt className="text-muted-foreground">{name}</dt>
          <dd className="grid grid-cols-[1fr_2.5rem] items-center gap-3">
            <span className="h-2 overflow-hidden rounded-full bg-muted">
              <motion.span
                className="block h-full rounded-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${(value / most) * 100}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </span>
            <b className="text-right font-medium">{text}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}
