import type { ReactElement } from 'react';

import { sideName } from '@/lib/names';

/** Buy or sell. The word says it, colour only supports. */
export const Side = ({ side }: { side: number }): ReactElement => (
  <span className={side > 0 ? 'text-up' : 'text-down'}>{sideName(side)}</span>
);
