import type { ReactElement } from 'react';

import { useIsWide } from '@/lib/useMediaQuery';

import { Docked } from './Docked';
import { Stacked } from './Stacked';
import type { DeskNode, DeskTab } from './types';

export interface DeskProps {
  /** Names the saved arrangement. */
  id: string;
  /** Define it outside the component, so that its panels keep their state. */
  tabs: DeskTab[];
  layout: DeskNode;
}

/** Panels to arrange freely on a wide screen, and one below the other on a phone. */
export const Desk = (props: DeskProps): ReactElement =>
  useIsWide() ? <Docked {...props} /> : <Stacked {...props} />;
