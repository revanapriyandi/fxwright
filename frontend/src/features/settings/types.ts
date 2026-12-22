import type { LucideIcon } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Settings } from '@/api/types';
import type { Draft } from '@/components/forms/useDraft';

export interface SectionProps {
  draft: Draft;
  settings: Settings;
}

export interface Section {
  path: string;
  name: string;
  Icon: LucideIcon;
  View: (props: SectionProps) => ReactElement;
}
