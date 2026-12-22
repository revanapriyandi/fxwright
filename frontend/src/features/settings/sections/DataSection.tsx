import { Database, Trash2, TriangleAlert } from 'lucide-react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { useErase, useStored } from '@/api/setup';
import type { DataPart } from '@/api/types';
import { useConfirm } from '@/components/confirm/context';
import { Loaded } from '@/components/Loaded';
import { Note } from '@/components/Note';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { Across, Group } from '../Group';
import { PARTS } from './data/parts';

/** Asks, deletes, and leads to the setup when no settings are left. */
function useDelete() {
  const confirm = useConfirm();
  const erase = useErase();
  const navigate = useNavigate();
  const ask = async (
    part: DataPart | 'all',
    name: string,
    what: string,
  ): Promise<void> => {
    const isAll = part === 'all';
    const question = {
      title: isAll ? t('Delete everything?') : t('Delete {name}?', { name }),
      text: `${what} ${t('This cannot be undone.')}`,
      yes: t('Delete'),
      danger: true,
      ...(isAll && { word: t('DELETE ALL') }),
    };
    if (!(await confirm(question))) return;
    erase.mutate([part], {
      onSuccess: ({ configured }) => {
        toast.success(t('Deleted'));
        if (!configured) void navigate('/setup');
      },
      onError: (error) => toast.error(error.message),
    });
  };
  return { ask, isBusy: erase.isPending };
}

/** What is stored on this computer, and how to get rid of it. */
export function DataSection(): ReactElement {
  const stored = useStored();
  const { bot } = useStatus();
  const { ask, isBusy } = useDelete();
  const isLocked = bot.running || bot.starting || isBusy;
  return (
    <Across>
      <Group
        title={t('Stored data')}
        Icon={Database}
        hint={t(
          'Everything stays on this computer. Here you can start a part of it over.',
        )}
      >
        {bot.running && (
          <Note tone="warn">{t('Stop the AI first. It is using this data.')}</Note>
        )}
        <Loaded query={stored} size="h-96">
          {(data) => (
            <ul className="divide-y">
              {PARTS.map(({ id, Icon, name, text, amount }) => (
                <li key={id} className="flex items-center gap-3 py-3 first:pt-0">
                  <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  <b className="min-w-0 flex-1 text-sm font-medium">{name}</b>
                  <span className="shrink-0 text-xs text-muted-foreground max-sm:sr-only">
                    {amount(data)}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isLocked}
                    aria-label={t('Delete {name}', { name })}
                    onClick={() => void ask(id, name, text)}
                  >
                    <Trash2 /> <span className="max-sm:sr-only">{t('Delete')}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </Group>
      <Group title={t('Start over completely')} Icon={TriangleAlert}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-prose text-sm text-muted-foreground">
            {t('As after a fresh installation.')}
          </p>
          <Button
            variant="destructive"
            disabled={isLocked}
            onClick={() =>
              void ask('all', '', t('Settings, keys, history and everything it learned.'))
            }
          >
            <Trash2 /> {t('Delete everything')}
          </Button>
        </div>
      </Group>
    </Across>
  );
}
