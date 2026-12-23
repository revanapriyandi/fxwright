import { ExternalLink } from 'lucide-react';
import { type ReactElement, type ReactNode, useState } from 'react';

import { Choice } from '@/components/Choice';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { SecretField } from '@/components/forms/SecretField';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { ClaudeCode, ClaudePackage } from './ClaudeCode';
import { secretOf, signsIn } from './connections';
import type { ConnectionProps } from './ConnectionPanel';
import { SignIn } from './SignIn';

const Outside = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}): ReactElement => (
  <Button asChild variant="link" size="sm" className="justify-self-start px-0">
    <a href={href} target="_blank" rel="noopener noreferrer">
      <ExternalLink /> {children}
    </a>
  </Button>
);

/** The key of an account, with the page where a new one is made. */
function ByKey({ draft, provider, connection }: ConnectionProps): ReactElement {
  const secret = secretOf(provider, connection.account);
  return (
    <div className="grid max-w-md gap-1">
      <SecretField
        key={secret}
        draft={draft}
        field={{
          path: secret,
          label: t('API key'),
          help: t('It stays with FXWright, in the file .env.'),
          optional: provider.id === 'custom',
        }}
      />
      {provider.console && <Outside href={provider.console}>{t('Get a key')}</Outside>}
      {provider.id === 'claude' && <ClaudePackage />}
    </div>
  );
}

/** For a server of the owner in the format of OpenAI. */
const AtAddress = ({ connection, onChange }: ConnectionProps): ReactElement => (
  <div className="max-w-md">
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
  </div>
);

type AccessProps = ConnectionProps & { onBusy: (busy: boolean) => void };

function BySigningIn({ provider, connection, onBusy }: AccessProps): ReactElement {
  const { id, name, accounts } = provider;
  if (id === 'claude') return <ClaudeCode isReady={accounts.includes(1)} />;
  return (
    <SignIn
      key={`${id}-${connection.account}`}
      provider={id}
      name={id === 'codex' ? 'ChatGPT' : name}
      account={connection.account}
      again={accounts.includes(connection.account)}
      onBusy={onBusy}
    />
  );
}

/** Two ways in, of which one is open. */
function EitherWay(props: AccessProps): ReactElement {
  const { draft, provider, connection } = props;
  const secret = secretOf(provider, connection.account);
  const hasKey = Boolean(draft.secrets[secret]) || draft.isStored(secret);
  const [way, setWay] = useState<'account' | 'key'>(hasKey ? 'key' : 'account');
  return (
    <>
      <Choice
        label={t('How to connect')}
        options={[
          ['account', t('With my account')],
          ['key', t('With an API key')],
        ]}
        value={way}
        onPick={setWay}
      />
      {way === 'account' ? <BySigningIn {...props} /> : <ByKey {...props} />}
    </>
  );
}

/** Only the ways in that this provider really has. */
export function Access(props: AccessProps): ReactElement {
  const { provider, connection } = props;
  const { id, key, console: page } = provider;
  const canSignIn = signsIn(provider, connection.account);
  return (
    <div className="grid justify-items-start gap-4 *:w-full">
      {id === 'custom' && <AtAddress {...props} />}
      {canSignIn && key && <EitherWay {...props} />}
      {canSignIn && !key && <BySigningIn {...props} />}
      {!canSignIn && key && <ByKey {...props} />}
      {id === 'ollama' && page && <Outside href={page}>{t('Install Ollama')}</Outside>}
    </div>
  );
}
