import type { ReactElement } from 'react';

import { OUTCOMES } from '@/lib/outcomes';

import { StatusBadge } from './StatusBadge';

export function OutcomeBadge({ value }: { value: string }): ReactElement {
  const [tone, text] = OUTCOMES[value] ?? ['off', value];
  return <StatusBadge tone={tone} text={text} />;
}
