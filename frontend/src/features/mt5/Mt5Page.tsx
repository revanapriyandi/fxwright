import type { ReactElement } from 'react';

import { useTerminals } from '@/api/queries';
import { Loaded } from '@/components/Loaded';
import { Page } from '@/components/Page';

import { LiveTerminal } from './LiveTerminal';
import { TerminalHere } from './TerminalHere';

/** The terminal itself, without leaving FXWright. */
export default function Mt5Page(): ReactElement {
  const terminals = useTerminals();
  return (
    <Page title="MetaTrader 5" fill>
      <Loaded query={terminals}>
        {(found) => (found.remote ? <LiveTerminal /> : <TerminalHere found={found} />)}
      </Loaded>
    </Page>
  );
}
