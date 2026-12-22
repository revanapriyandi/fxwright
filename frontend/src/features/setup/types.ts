import type { LucideIcon } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Probe, Settings } from '@/api/types';
import type { Draft } from '@/components/forms/useDraft';

import type { About } from './about';
import type { Planning } from './usePlanning';

/** What the steps of the installer share. */
export interface Setup {
  settings: Settings;
  draft: Draft;
  probe: Probe | null;
  setProbe: (probe: Probe | null) => void;
  about: About;
  setAbout: (update: Partial<About>) => void;
  planning: Planning;
  autostart: boolean;
  setAutostart: (on: boolean) => void;
  practice: boolean;
  /** Real money is at stake. */
  isReal: boolean;
  equity: number;
  currency: string;
  /** Leave the installer. */
  done: () => void;
}

export interface Step {
  name: string;
  Icon: LucideIcon;
  title: string;
  /** The words on the button that leads on. */
  next?: string;
  View: (props: { setup: Setup }) => ReactElement;
  /** Why it is too early to continue, or null. */
  problem?: (setup: Setup) => string | null;
  /** What starts when the owner continues. */
  onNext?: (setup: Setup) => void;
}
