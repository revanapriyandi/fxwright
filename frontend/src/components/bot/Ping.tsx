import type { ReactElement } from 'react';

import { useFlow } from '@/api/live';
import { formatFixed } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const [FAST, SLOW] = [100, 300]; // milliseconds

function colorOf(ms: number): string {
  if (ms < FAST) return 'text-up';
  return ms < SLOW ? 'text-warn' : 'text-down';
}

/** How long the latest price took from the broker to this screen. It moves with the data. */
export function Ping(): ReactElement | null {
  const flow = useFlow();
  if (!flow) return null;
  const { total, ping, read, send } = flow;
  const title = t(
    'From the broker to this screen. Broker {ping} ms, reading {read} ms, sending {send} ms.',
    {
      ping: ping === null ? '–' : formatFixed(ping, 1),
      read: formatFixed(read, 1),
      send: formatFixed(send, 1),
    },
  );
  return (
    <span
      title={title}
      className={cn(
        'min-w-11 text-right text-xs font-medium max-sm:hidden',
        colorOf(total),
      )}
    >
      <span className="sr-only">{title} </span>
      <span aria-hidden>{formatFixed(total, total < 10 ? 1 : 0)} ms</span>
    </span>
  );
}
