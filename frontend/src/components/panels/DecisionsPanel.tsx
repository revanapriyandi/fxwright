import type { ReactElement } from 'react';

import { useDecisions } from '@/api/queries';
import { DecisionTable } from '@/components/DecisionTable';
import { Loaded } from '@/components/Loaded';

const LATEST = 100;

export function DecisionsPanel(): ReactElement {
  const decisions = useDecisions({ limit: LATEST });
  return <Loaded query={decisions}>{(items) => <DecisionTable items={items} />}</Loaded>;
}
