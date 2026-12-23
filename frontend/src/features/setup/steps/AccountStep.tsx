import { Dumbbell, LoaderCircle, MonitorCog, Search, Wallet } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { useTerminals } from '@/api/queries';
import type { Terminal, Terminals as Offer } from '@/api/types';
import { DraftField } from '@/components/forms/DraftField';
import { PRACTICE_BALANCE } from '@/components/forms/fields/broker';
import { adopt } from '@/components/install/values';
import { Loading } from '@/components/Loading';
import { AccountTrouble } from '@/components/mt5/AccountPlan';
import { RemoteScreen } from '@/components/mt5/RemoteScreen';
import { useProbe } from '@/components/mt5/useProbe';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { Block } from '../Block';
import type { Setup } from '../types';
import { ByHand } from './ByHand';
import { SourceCard } from './SourceCard';

/** Connects a terminal, and takes over everything its account can tell. */
function useTerminal({ settings, draft, setProbe }: Setup, connector: boolean) {
  const probe = useProbe(connector);
  const connect = (terminal: Terminal): void => {
    draft.set('broker.type', 'mt5');
    draft.set('broker.terminal_path', terminal.path);
    setProbe(null);
    probe.mutate(terminal, {
      onSuccess: (found) => {
        const { mode, broker, markets, risk } = adopt(draft.values, settings, found);
        Object.entries({ mode, broker, markets, risk }).forEach(([key, value]) =>
          draft.set(key, value),
        );
        setProbe(found.probe);
      },
    });
  };
  return { ...probe, connect };
}

type Login = Pick<Terminal, 'server' | 'login'>;

const describe = ({ server, login }: Login): string =>
  server ? `${server}${login ? `, ${login}` : ''}` : t('No account used yet');

const Searching = (): ReactElement => (
  <div className="flex items-center gap-4 rounded-xl border border-dashed bg-card/60 p-5 text-sm text-muted-foreground">
    <Search aria-hidden className="size-6" />
    {t(
      'Looking for MetaTrader 5. Install it from your broker and log in to a demo account; it appears here by itself.',
    )}
  </div>
);

/** The terminals on this computer. Each press reads the account that is open there. */
function Terminals({ setup, offer }: { setup: Setup; offer: Offer }): ReactElement {
  const { draft, practice, probe } = setup;
  const { connect, isPending, stage, error } = useTerminal(setup, offer.connector);
  const chosen = practice ? null : draft.get('broker.terminal_path');
  const [asked, setAsked] = useState<Terminal | null>(null);
  return (
    <>
      <RemoteScreen
        isOpen={asked !== null}
        onClose={() => setAsked(null)}
        onDone={() => {
          if (asked) connect(asked);
          setAsked(null);
        }}
      />
      {offer.terminals.map((one) => {
        const isChosen = one.path === chosen;
        const isBusy = isPending && isChosen;
        const isDone = isChosen && Boolean(probe);
        // On a server nobody sits in front of the terminal, so its screen comes here.
        const needsLogin = offer.remote && !one.login && !isDone;
        return (
          <SourceCard
            key={one.path}
            Icon={isBusy ? LoaderCircle : MonitorCog}
            title={one.name}
            text={isDone && probe ? describe(probe) : describe(one)}
            badge={one.running ? t('Open now') : undefined}
            action={isDone ? t('Read again') : needsLogin ? t('Log in') : t('Connect')}
            onPick={() => (needsLogin ? setAsked(one) : connect(one))}
            {...{ isChosen, isBusy, isDone }}
          />
        );
      })}
      <div aria-live="polite" className="grid gap-3 empty:hidden">
        {isPending && <Loading text={stage} />}
        {error && <Note tone="bad">{error.message}</Note>}
        {offer.remote && offer.terminals.length > 0 && !isPending && (
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() => setAsked(offer.terminals[0])}
          >
            <MonitorCog /> {t('Show the screen of MetaTrader 5')}
          </Button>
        )}
        {chosen !== null && probe && (
          <AccountTrouble probe={probe} terminal={offer.terminals[0]} />
        )}
      </div>
    </>
  );
}

export function AccountStep({ setup }: { setup: Setup }): ReactElement {
  const { draft, practice, setProbe } = setup;
  const { data: offer } = useTerminals();
  const practise = (): void => {
    draft.set('broker.type', 'practice');
    setProbe(null);
  };
  return (
    <>
      <Block Icon={Wallet} title={t('Accounts and practice')}>
        <div className="grid gap-3" role="group" aria-label={t('Account')}>
          {offer?.terminals.length ? (
            <Terminals setup={setup} offer={offer} />
          ) : (
            offer?.supported !== false && <Searching />
          )}
          <SourceCard
            Icon={Dumbbell}
            title={t('Practise with generated prices')}
            text={t('No account needed. See how everything works first.')}
            isChosen={practice}
            isDone={practice}
            action={t('Practise')}
            onPick={practise}
          />
        </div>
        {practice && (
          <div className="max-w-sm">
            <DraftField draft={draft} field={PRACTICE_BALANCE} />
          </div>
        )}
      </Block>
      {!practice && <ByHand setup={setup} />}
    </>
  );
}

export function accountProblem({ practice, probe }: Setup): string | null {
  if (practice) return null;
  if (!probe) return t('Connect an account first, or practise with generated prices.');
  if (!probe.login || !probe.server)
    return t('Log in to an account in MetaTrader 5 first.');
  if (!probe.can_trade) {
    return t(
      'Press the button Algo Trading at the top of MetaTrader 5, then check again.',
    );
  }
  return null;
}
