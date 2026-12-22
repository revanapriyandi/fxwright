import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { post } from '@/api/client';
import type { AgentPermission, AgentState } from '@/api/types';
import { lang } from '@/lib/i18n';
import { createStore } from '@/lib/store';

/** Whether the agent is open beside the page. */
export const agentOpen = createStore(false, 'fxwright-agent');

export type AgentAct =
  | { action: 'say'; text: string }
  | { action: 'answer'; id: string; yes: boolean }
  | { action: 'wake' }
  | { action: 'permit'; permission: AgentPermission; accept_live_risk?: boolean }
  | { action: 'clear' };

export function useAgentAct(): (act: AgentAct) => void {
  const queries = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: (act: AgentAct) => post<AgentState>('agent', { ...act, language: lang }),
    onSuccess: (state) => queries.setQueryData(['agent'], state),
    onError: (error) => toast.error(error.message),
  });
  return mutate;
}

/** Hands something on screen to the agent, from anywhere in the interface. */
export function useAskAgent(): (text: string) => void {
  const act = useAgentAct();
  return (text) => {
    agentOpen.set(true);
    act({ action: 'say', text });
  };
}
