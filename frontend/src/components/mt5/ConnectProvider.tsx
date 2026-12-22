import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, type ReactNode, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { useSettings, useTerminals } from '@/api/queries';
import type { Found } from '@/components/install/values';

import { ConnectDialog } from './ConnectDialog';
import { ConnectContext } from './context';
import { NotFoundDialog } from './NotFoundDialog';

const STORAGE = 'fxwright-mt5-declined';

interface Props {
  /** Offer it unasked, because no real broker is connected yet. */
  isWanted: boolean;
  children: ReactNode;
}

/** Offers to connect as soon as MetaTrader 5 shows up. Declined once, it stays quiet. */
export function ConnectProvider({ isWanted, children }: Props): ReactElement {
  const queries = useQueryClient();
  const navigate = useNavigate();
  const settings = useSettings();
  const { data: offer } = useTerminals();
  const [asked, setAsked] = useState(false);
  const [declined, setDeclined] = useState(() => localStorage.getItem(STORAGE) !== null);
  const [chosen, setChosen] = useState<Found | null>(null);
  const connection = useMemo(() => ({ open: () => setAsked(true), chosen }), [chosen]);

  const close = (): void => {
    localStorage.setItem(STORAGE, 'yes');
    setDeclined(true);
    setAsked(false);
  };
  const finish = async (): Promise<void> => {
    close();
    await queries.invalidateQueries();
    await navigate('/');
  };
  const customize = (found: Found): void => {
    close();
    setChosen(found);
    void navigate('/setup');
  };

  const hasTerminal = Boolean(offer?.terminals.length);
  const isOpen = asked || (isWanted && !declined && hasTerminal);
  return (
    <ConnectContext value={connection}>
      {children}
      {isOpen && offer && hasTerminal && settings.data && (
        <ConnectDialog
          settings={settings.data}
          offer={offer}
          onClose={close}
          onDone={() => void finish()}
          onCustomize={customize}
        />
      )}
      {asked && offer && !hasTerminal && (
        <NotFoundDialog supported={offer.supported} onClose={() => setAsked(false)} />
      )}
    </ConnectContext>
  );
}
