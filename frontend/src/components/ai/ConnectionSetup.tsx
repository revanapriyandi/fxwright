import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, PlugZap } from 'lucide-react';
import type { ReactElement } from 'react';

import { checkConnection } from '@/api/ai';
import { ActionButton } from '@/components/ActionButton';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { SecretField } from '@/components/forms/SecretField';
import { Select } from '@/components/forms/Select';
import { Switch } from '@/components/forms/Switch';
import { TextInput } from '@/components/forms/TextInput';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t, tx } from '@/lib/i18n';

import type { ConnectionProps } from './ConnectionCard';
import { isReady, secretOf } from './connections';
import { ModelPicker } from './ModelPicker';
import { SignIn } from './SignIn';

const LINKS: Partial<Record<string, string>> = {
  codex: t('Install Codex'),
  ollama: t('Install Ollama'),
};

/** Ways in: a click, a key, or a program to install. */
function Access({ draft, provider, connection }: ConnectionProps): ReactElement {
  const { id, console, one_click } = provider;
  const { account } = connection;
  const queries = useQueryClient();
  const test = useMutation({
    mutationFn: () => checkConnection(connection, draft.secrets),
    onSettled: () => queries.invalidateQueries({ queryKey: ['ai-health'] }),
  });
  // Claude keeps one sign-in per computer; further accounts there use a key.
  const canSignIn = (one_click || id === 'codex') && !(id === 'claude' && account > 1);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        {canSignIn && (
          <SignIn
            provider={id}
            account={account}
            again={isReady(connection, provider, draft)}
          />
        )}
        {console && (
          <Button asChild variant="outline" size="sm">
            <a href={console} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> {LINKS[id] ?? t('Get a key')}
            </a>
          </Button>
        )}
        <ActionButton
          variant="outline"
          size="sm"
          busy={test.isPending}
          onClick={() => test.mutate()}
        >
          <PlugZap /> {t('Test')}
        </ActionButton>
      </div>
      {test.data && (
        <Note tone={test.data.ok ? 'good' : 'bad'}>{tx(test.data.text)}</Note>
      )}
      {test.error && <Note tone="bad">{test.error.message}</Note>}
    </div>
  );
}

export function ConnectionSetup(props: ConnectionProps): ReactElement {
  const { draft, provider, connection, accounts, onChange } = props;
  const secret = secretOf(provider, connection.account);
  return (
    <div data-rows className="divide-y border-t px-3 *:py-2.5">
      <Access {...props} />
      {accounts.length > 1 && (
        <FieldLayout path="account" label={t('Account')}>
          {(control) => (
            <Select
              options={accounts.map((n) => [
                String(n),
                provider.accounts.includes(n)
                  ? t('Account {n}', { n })
                  : t('Account {n}, new', { n }),
              ])}
              value={String(connection.account)}
              onPick={(n) => onChange({ account: Number(n) })}
              {...control}
            />
          )}
        </FieldLayout>
      )}
      {secret && (
        <SecretField
          key={secret}
          draft={draft}
          field={{
            path: secret,
            label: t('API key'),
            help: t('It stays on this computer, in the file .env.'),
            optional: provider.one_click,
          }}
        />
      )}
      {provider.id === 'custom' && (
        <FieldLayout
          path="ai.custom_url"
          label={t('Address')}
          help={t('A server in the format of OpenAI, e.g. http://localhost:1234/v1')}
        >
          {(control) => (
            <TextInput
              value={connection.url}
              onChange={(event) => onChange({ url: event.target.value })}
              {...control}
            />
          )}
        </FieldLayout>
      )}
      <FieldLayout path="ai.model" label={t('Model')}>
        {() => <ModelPicker {...props} />}
      </FieldLayout>
      <Switch
        path="ai.light"
        label={t('For light work first')}
        help={t(
          'Summaries, explanations and lessons go here first, which keeps the limit of the others free for trades.',
        )}
        on={connection.light}
        onChange={(light) => onChange({ light })}
      />
      <Switch
        path="ai.enabled"
        label={t('Switched on')}
        on={connection.enabled}
        onChange={(enabled) => onChange({ enabled })}
      />
    </div>
  );
}
