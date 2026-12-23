import { useMutation } from '@tanstack/react-query';
import { Copy, ExternalLink, LogIn } from 'lucide-react';
import { type ReactElement, type ReactNode, useState } from 'react';
import { toast } from 'sonner';

import { post } from '@/api/client';
import type { SignInNote } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { TextInput } from '@/components/forms/TextInput';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { useSignIn } from './useSignIn';

const Step = ({ n, children }: { n: number; children: ReactNode }): ReactElement => (
  <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-2.5">
    <span className="grid size-6 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
      {n}
    </span>
    <div className="grid justify-items-start gap-2 pt-0.5 text-sm">{children}</div>
  </li>
);

/** The page of the provider ends with a code, which is brought back by hand. */
function BringBack(): ReactElement {
  const [code, setCode] = useState('');
  const send = useMutation({ mutationFn: () => post('ai/code', { code }) });
  return (
    <form
      className="grid w-full max-w-md gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (code.trim()) send.mutate();
      }}
    >
      <div className="flex gap-2">
        <TextInput
          id="sign-in-code"
          aria-label={t('Code from the page')}
          autoComplete="one-time-code"
          spellCheck={false}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        <ActionButton
          type="submit"
          busy={send.isPending || send.isSuccess}
          disabled={!code.trim()}
        >
          {t('Connect')}
        </ActionButton>
      </div>
      {send.error && <Note tone="bad">{send.error.message}</Note>}
    </form>
  );
}

/** FXWright runs on another computer, so the owner signs in here and links the two. */
function Elsewhere({ note }: { note: SignInNote }): ReactElement {
  const { url, code, wants_code } = note;
  const copy = (): void => {
    void navigator.clipboard.writeText(code).then(() => toast.success(t('Copied')));
  };
  return (
    <ol className="grid gap-4 rounded-lg border border-primary/30 bg-primary/5 p-4">
      <Step n={1}>
        <Button asChild size="sm">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink /> {t('Open the sign-in page')}
          </a>
        </Button>
      </Step>
      {code && (
        <Step n={2}>
          {t('Enter this code there. It is valid for 15 minutes.')}
          <button
            type="button"
            onClick={copy}
            aria-label={t('Copy the code {code}', { code })}
            className="flex items-center gap-3 rounded-lg border bg-background px-4 py-2 font-mono text-2xl font-semibold tracking-widest outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            {code}
            <Copy aria-hidden className="size-4 text-muted-foreground" />
          </button>
        </Step>
      )}
      {wants_code && (
        <Step n={2}>
          {t('Copy the code from the end of that page, and paste it here.')}
          <BringBack />
        </Step>
      )}
      {!code && !wants_code && (
        <Step n={2}>{t('Allow FXWright there. This page then goes on by itself.')}</Step>
      )}
    </ol>
  );
}

interface Props {
  provider: string;
  name: string;
  account: number;
  again: boolean;
  onBusy: (busy: boolean) => void;
}

/** One click to an AI, without creating a key by hand. */
export function SignIn({ provider, name, account, again, onBusy }: Props): ReactElement {
  const { mutate, isPending, stage, note, error } = useSignIn(provider, account);
  const label = again ? t('Sign in again') : t('Sign in with {name}', { name });
  return (
    <div className="grid gap-3">
      <ActionButton
        className="justify-self-start"
        variant={again ? 'outline' : 'default'}
        busy={isPending}
        onClick={() => {
          onBusy(true);
          mutate(undefined, { onSettled: () => onBusy(false) });
        }}
      >
        <LogIn /> {isPending ? stage : label}
      </ActionButton>
      {note && <Elsewhere note={note} />}
      {error && <Note tone="bad">{error.message}</Note>}
    </div>
  );
}
