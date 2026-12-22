import type { ReactElement } from 'react';

import { JevAccess } from '@/features/settings/JevAccess';
import type { SectionProps } from '@/features/settings/types';

/** Who looks at a trade once more before it is opened. */
export const GuardPart = ({ draft }: SectionProps): ReactElement => (
  <JevAccess draft={draft} />
);
