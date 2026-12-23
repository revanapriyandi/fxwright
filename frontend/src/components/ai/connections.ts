import type { AiConnection, AiProvider, Settings } from '@/api/types';
import type { Draft } from '@/components/forms/useDraft';
import { t } from '@/lib/i18n';

const MOST_ACCOUNTS = 9;

export const nameOf = ({ id, name }: AiProvider): string =>
  id === 'custom' ? t('Your own') : name;

/** Claude Code keeps one sign-in per computer; further accounts of Claude use a key. */
export const signsIn = ({ id, one_click }: AiProvider, account: number): boolean =>
  one_click || id === 'codex' || (id === 'claude' && account === 1);

/** The name the server gives a connection, as in config/schema.py. */
export const idOf = ({ provider, account, model }: AiConnection): string =>
  `${provider}-${account}-${model}`;

/** Splits such a name again, for showing who answered. */
export function partsOf(id: string): { provider: string; model: string } {
  const [provider = '', , ...model] = id.split('-');
  return { provider, model: model.join('-') };
}

/** The secret of an account: OPENAI_API_KEY, then OPENAI_API_KEY_2 and so on. */
export const secretOf = ({ key }: AiProvider, account: number): string =>
  key && account > 1 ? `${key}_${account}` : key;

/** Whether this connection can answer, also with a key that is not saved yet. */
export function isReady(
  { provider: id, account, url }: AiConnection,
  provider: AiProvider,
  draft: Draft,
): boolean {
  if (id === 'custom') return Boolean(url);
  const name = secretOf(provider, account);
  return provider.accounts.includes(account) || Boolean(name && draft.secrets[name]);
}

/** The list in the settings, and everything that can be done with it. */
export function useConnections(draft: Draft, settings: Settings) {
  const { connections } = draft.values.ai as { connections: AiConnection[] };
  const save = (next: AiConnection[]): void => draft.set('ai.connections', next);
  return {
    connections,
    save,
    providerOf: (id: string): AiProvider =>
      settings.ai.find((one) => one.id === id) ?? settings.ai[0],
    add: ({ id, first }: AiProvider): void =>
      save([
        ...connections,
        // The same model twice makes no sense, so a second one starts without a model.
        {
          provider: id,
          model: connections.some((one) => one.provider === id) ? '' : first,
          account: 1,
          url: '',
          light: false,
          enabled: true,
        },
      ]),
    change: (index: number, update: Partial<AiConnection>): void =>
      save(connections.map((one, i) => (i === index ? { ...one, ...update } : one))),
    remove: (index: number): void => save(connections.filter((_, i) => i !== index)),
    move: (index: number, step: 1 | -1): void => {
      const next = [...connections];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      save(next);
    },
  };
}

/** Accounts to choose from: the ones in use, and one more. */
export function accountsOf(
  { id, key, accounts }: AiProvider,
  connections: AiConnection[],
): number[] {
  if (!key && id !== 'codex') return [1];
  const used = connections.filter((one) => one.provider === id).map((one) => one.account);
  const most = Math.min(Math.max(1, ...accounts, ...used) + 1, MOST_ACCOUNTS);
  return Array.from({ length: most }, (_, i) => i + 1);
}
