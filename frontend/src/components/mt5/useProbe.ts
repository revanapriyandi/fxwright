import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { runJob } from '@/api/client';
import type { Probe, Terminal } from '@/api/types';
import type { Found } from '@/components/install/values';
import { t } from '@/lib/i18n';

/** Installs the connector when it is missing, then reads the account. Sends no order. */
export function useProbe(connector: boolean) {
  const [stage, setStage] = useState('');
  const probe = useMutation({
    mutationFn: async (terminal: Terminal): Promise<Found> => {
      if (!connector) {
        setStage(t('Installing the official MetaTrader 5 package'));
        await runJob('add', { package: 'mt5' });
      }
      setStage(
        terminal.running
          ? t('Reading your account and its markets')
          : t('Opening MetaTrader 5 and reading your account. This can take a minute.'),
      );
      const broker = { type: 'mt5', terminal_path: terminal.path };
      return { terminal, probe: await runJob<Probe>('probe', { broker }) };
    },
  });
  return { ...probe, stage };
}
