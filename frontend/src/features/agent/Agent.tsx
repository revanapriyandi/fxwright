import { Bot, Trash2, X } from 'lucide-react';
import type { ReactElement } from 'react';

import { useAgent } from '@/api/desk';
import type { AgentPermission, AgentState } from '@/api/types';
import { type AgentAct, agentOpen, useAgentAct } from '@/components/agent/ask';
import { AiLogo } from '@/components/ai/AiLogo';
import { partsOf } from '@/components/ai/connections';
import { QuickConnect } from '@/components/ai/QuickConnect';
import { useConfirm } from '@/components/confirm/context';
import { ALONE_WITH_REAL_MONEY } from '@/components/confirm/live';
import { Loaded } from '@/components/Loaded';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { Composer } from './Composer';
import { Conversation } from './Conversation';
import { MissionBar } from './MissionBar';
import { useScreenActions } from './useScreenActions';

const Welcome = (): ReactElement => (
  <div className="grid gap-4 p-4">
    <p className="text-sm text-muted-foreground">
      {t(
        'It watches the market, reads the news and operates this whole interface for you. Choose the AI it thinks with.',
      )}
    </p>
    <QuickConnect />
  </div>
);

/** Which AI answered last. It can change on its own when a limit is reached. */
function Answerer({ id }: { id: string }): ReactElement {
  const { provider, model } = partsOf(id);
  return (
    <>
      <AiLogo id={provider} className="size-3.5" />
      <span className="truncate">{model}</span>
    </>
  );
}

/** Acting alone with real money takes a word that nobody types by accident. */
function usePermit(act: (act: AgentAct) => void) {
  const confirm = useConfirm();
  const { mode } = useStatus();
  return async (permission: AgentPermission): Promise<void> => {
    const isSerious = permission === 'act' && mode === 'live';
    if (isSerious && !(await confirm(ALONE_WITH_REAL_MONEY))) return;
    act({ action: 'permit', permission, accept_live_risk: isSerious });
  };
}

function Desk({ state, act }: { state: AgentState; act: (act: AgentAct) => void }) {
  const permit = usePermit(act);
  if (!state.ready) return <Welcome />;
  return (
    <>
      <MissionBar
        state={state}
        onWake={() => act({ action: 'wake' })}
        onPermit={(permission) => void permit(permission)}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Conversation
          state={state}
          onAnswer={(id, yes) => act({ action: 'answer', id, yes })}
        />
      </div>
      <Composer
        busy={state.busy}
        isEmpty={state.items.length === 0}
        onSay={(text) => act({ action: 'say', text })}
      />
    </>
  );
}

/** The agent beside the page. It works by itself, and every action it takes is visible here. */
export function Agent(): ReactElement {
  const query = useAgent(true);
  const act = useAgentAct();
  useScreenActions(query.data);
  return (
    <aside
      aria-label={t('AI agent')}
      className="fixed inset-0 z-40 flex flex-col border-l bg-card lg:static lg:z-auto lg:w-96 lg:shrink-0"
    >
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
        <Bot aria-hidden className="size-4 text-primary" />
        <h2 className="shrink-0 text-sm font-semibold">{t('AI agent')}</h2>
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground">
          {query.data?.by && <Answerer id={query.data.by} />}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('Clear the conversation')}
          title={t('Clear the conversation')}
          onClick={() => act({ action: 'clear' })}
        >
          <Trash2 />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('Close the AI agent')}
          onClick={() => agentOpen.set(false)}
        >
          <X />
        </Button>
      </header>
      <Loaded query={query} size="m-3 h-40">
        {(state) => <Desk state={state} act={act} />}
      </Loaded>
    </aside>
  );
}
