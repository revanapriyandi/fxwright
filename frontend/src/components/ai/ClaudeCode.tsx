import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, ExternalLink, RefreshCw } from 'lucide-react';
import type { ReactElement } from 'react';
import { toast } from 'sonner';

import { runJob } from '@/api/client';
import { useSettings } from '@/api/queries';
import { ActionButton } from '@/components/ActionButton';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { Step } from './SignIn';

const COMMAND = 'claude auth login';

/** The sign-in belongs to Claude Code. Here is only told how, and looked whether it is done. */
export function ClaudeCode({ isReady }: { isReady: boolean }): ReactElement {
  const queries = useQueryClient();
  const look = useMutation({
    mutationFn: () => queries.refetchQueries({ queryKey: ['settings'] }),
  });
  if (isReady) {
    return (
      <Note tone="good">
        {t(
          'Claude Code answers, with the account you are signed in to there. This uses up the limit of your plan.',
        )}
      </Note>
    );
  }
  const copy = (): void => {
    void navigator.clipboard.writeText(COMMAND).then(() => toast.success(t('Copied')));
  };
  return (
    <ol className="grid gap-4 rounded-lg border border-primary/30 bg-primary/5 p-4">
      <Step n={1}>
        {t('Install Claude Code on the computer FXWright runs on.')}
        <Button asChild variant="outline" size="sm">
          <a
            href="https://code.claude.com/docs/en/setup"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink /> {t('How to install it')}
          </a>
        </Button>
      </Step>
      <Step n={2}>
        {t('Sign in there with your Claude account, in a terminal.')}
        <button
          type="button"
          onClick={copy}
          aria-label={t('Copy the command {command}', { command: COMMAND })}
          className="flex items-center gap-3 rounded-lg border bg-background px-3 py-2 font-mono text-sm outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          {COMMAND}
          <Copy aria-hidden className="size-4 text-muted-foreground" />
        </button>
      </Step>
      <Step n={3}>
        <ActionButton size="sm" busy={look.isPending} onClick={() => look.mutate()}>
          <RefreshCw /> {t('Check again')}
        </ActionButton>
        {look.isSuccess && (
          <Note tone="warn">{t('Nobody is signed in to Claude Code there yet.')}</Note>
        )}
      </Step>
    </ol>
  );
}

/** A key is used through Anthropic's own package, which is not there from the start. */
export function ClaudePackage(): ReactElement | null {
  const queries = useQueryClient();
  const { data: settings } = useSettings();
  const add = useMutation({
    mutationFn: () => runJob('add', { package: 'claude' }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ['settings'] }),
  });
  if (!settings || settings.packages.claude) return null;
  return (
    <div className="grid justify-items-start gap-2">
      <ActionButton
        variant="outline"
        size="sm"
        busy={add.isPending}
        onClick={() => add.mutate()}
      >
        <Download /> {t('Install the official Claude package')}
      </ActionButton>
      {add.error && <Note tone="bad">{add.error.message}</Note>}
    </div>
  );
}
