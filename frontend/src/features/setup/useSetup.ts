import { useEffect, useState } from 'react';

import type { Probe, Settings } from '@/api/types';
import { useDraft } from '@/components/forms/useDraft';
import { adopt, firstValues, type Found } from '@/components/install/values';

import { FIRST_ABOUT } from './about';
import { forget, keep, recall } from './kept';
import type { Setup } from './types';
import { usePlanning } from './usePlanning';

const EXAMPLE_EQUITY = 1000;

/** Where the setup begins. Only a first one is picked up again; later the settings are true. */
function begin(settings: Settings, found: Found | null) {
  const old = settings.configured ? null : recall();
  const values = old?.values ?? firstValues(settings);
  return {
    old,
    values: found ? adopt(values, settings, found) : values,
    probe: found?.probe ?? old?.probe ?? null,
    about: old?.about ?? FIRST_ABOUT,
  };
}

/** `found` is an account that MetaTrader 5 has already shown. */
export function useSetup(
  settings: Settings,
  found: Found | null,
  done: () => void,
): Setup {
  const [start] = useState(() => begin(settings, found));
  const draft = useDraft(settings, start.values);
  const [probe, setProbe] = useState<Probe | null>(start.probe);
  const [about, setAbout] = useState(start.about);
  const [autostart, setAutostart] = useState(settings.autostart !== null);
  const practice = draft.get('broker.type') === 'practice';
  const planning = usePlanning(draft, practice ? null : probe, about, start.old);

  const { values } = draft;
  useEffect(() => {
    if (!settings.configured) keep({ values, probe, about });
  }, [settings.configured, values, probe, about]);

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
    done: () => {
      forget();
      done();
    },
  };
}
