import { useState } from 'react';

import type { Probe, Settings } from '@/api/types';
import { useDraft } from '@/components/forms/useDraft';
import { adopt, firstValues, type Found } from '@/components/install/values';

import { FIRST_ABOUT } from './about';
import type { Setup } from './types';
import { usePlanning } from './usePlanning';

const EXAMPLE_EQUITY = 1000;

/** `found` is an account that MetaTrader 5 has already shown. */
export function useSetup(
  settings: Settings,
  found: Found | null,
  done: () => void,
): Setup {
  const [initial] = useState(() => {
    const values = firstValues(settings);
    return found ? adopt(values, settings, found) : values;
  });
  const draft = useDraft(settings, initial);
  const [probe, setProbe] = useState<Probe | null>(found?.probe ?? null);
  const [about, setAbout] = useState(FIRST_ABOUT);
  const [autostart, setAutostart] = useState(settings.autostart !== null);
  const practice = draft.get('broker.type') === 'practice';
  const planning = usePlanning(draft, practice ? null : probe, about);

  const known = practice ? Number(draft.get('broker.practice_balance')) : probe?.equity;
  return {
    settings,
    draft,
    probe,
    setProbe,
    about,
    setAbout: (update) => setAbout((old) => ({ ...old, ...update })),
    planning,
    autostart,
    setAutostart,
    practice,
    isReal: !practice && probe?.is_demo === false,
    equity: known || EXAMPLE_EQUITY,
    currency: practice ? 'USD' : (probe?.currency ?? ''),
    done,
  };
}
