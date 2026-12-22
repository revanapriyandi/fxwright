import type { Period } from '@/lib/periods';
import { createStore } from '@/lib/store';

/** How far back the account curve and the figures look. */
export const period = createStore<Period>('30', 'fxwright-period');
