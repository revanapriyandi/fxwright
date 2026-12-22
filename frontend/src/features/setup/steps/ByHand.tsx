import { Keyboard } from 'lucide-react';
import type { ReactElement } from 'react';

import { ApiError } from '@/api/client';
import { useJob } from '@/api/mutations';
import type { Probe } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { DraftField, DraftFields } from '@/components/forms/DraftField';
import { MT5_LOGIN, TERMINAL_PATH } from '@/components/forms/fields/broker';
import { Switch } from '@/components/forms/Switch';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { t, tx } from '@/lib/i18n';

import { Fold } from '../Fold';
import type { Setup } from '../types';

function explain(error: Error): string {
  const fields = error instanceof ApiError ? error.fields : [];
  return fields.length
    ? fields.map((field) => tx(field.message)).join(' ')
    : error.message;
}

/** Use what the connection revealed: the server clock and markets this broker has. */
function adoptProbe({ draft, settings, setProbe }: Setup, probe: Probe): void {
  setProbe(probe);
  draft.set('mode', probe.is_demo ? 'demo' : 'live');
  if (probe.server_offset_hours !== null) {
    draft.set('broker.server_offset_hours', probe.server_offset_hours);
  }
  const isKnown = draft.values.markets.every(({ symbol }) =>
    probe.symbols.includes(symbol),
  );
  if (!isKnown && probe.markets.length) {
    const { strategies } = settings;
    const next = probe.markets.map((symbol) => ({ symbol, timeframe: 'H1', strategies }));
    draft.set('markets', next);
  }
}

/** For a login of its own or a terminal in an unusual place. */
export function ByHand({ setup }: { setup: Setup }): ReactElement {
  const { draft, setProbe } = setup;
  const test = useJob<Probe>('probe');
  const logsIn = draft.get('broker.server') !== null;
  const toggleLogin = (on: boolean): void => {
    draft.set('broker.server', on ? '' : null);
    if (!on) MT5_LOGIN.slice(1).forEach(({ path }) => draft.setSecret(path, undefined));
  };
  const check = (): void => {
    setProbe(null);
    test.mutate(
      { broker: draft.values.broker, secrets: draft.secrets },
      { onSuccess: (found) => adoptProbe(setup, found) },
    );
  };
  return (
    <Fold Icon={Keyboard} title={t('Enter it by hand')}>
      <Switch
        label={t('Let the AI log in by itself')}
        help={t(
          'Useful on a server. Without it, the AI uses the account already open in MetaTrader 5.',
        )}
        on={logsIn}
        onChange={toggleLogin}
      />
      <div className="grid gap-5 md:grid-cols-2">
        {logsIn && <DraftFields draft={draft} fields={MT5_LOGIN} />}
        <DraftField draft={draft} field={TERMINAL_PATH} />
      </div>
      <ActionButton
        variant="outline"
        className="justify-self-start"
        onClick={check}
        busy={test.isPending}
      >
        {t('Check the connection')}
      </ActionButton>
      <div aria-live="polite">
        {test.isPending && (
          <Loading text={t('Connecting to MetaTrader 5. This can take a minute.')} />
        )}
        {test.error && (
          <Note tone="bad">
            <b>{t('No connection.')}</b> {explain(test.error)}
          </Note>
        )}
      </div>
    </Fold>
  );
}
