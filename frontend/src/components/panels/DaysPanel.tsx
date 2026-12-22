import type { ReactElement } from 'react';

import { useReport } from '@/api/queries';
import { CalendarHeatmap } from '@/components/CalendarHeatmap';
import { Scroll } from '@/components/desk/Scroll';
import { Loaded } from '@/components/Loaded';
import { useStatus } from '@/components/status';

const WEEKS = 13;

export function DaysPanel(): ReactElement {
  const { beat } = useStatus();
  const report = useReport({ days: WEEKS * 7 });
  return (
    <Loaded query={report}>
      {({ days }) => (
        <Scroll>
          <CalendarHeatmap days={days} weeks={WEEKS} currency={beat.currency ?? ''} />
        </Scroll>
      )}
    </Loaded>
  );
}
