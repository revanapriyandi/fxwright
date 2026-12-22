import { ArrowDown, ArrowUp, ChevronDown, Feather, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { type ReactElement, useState } from 'react';

import type { AiConnection, AiHealth, AiProvider } from '@/api/types';
import type { Draft } from '@/components/forms/useDraft';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { AiLogo } from './AiLogo';
import { ConnectionSetup } from './ConnectionSetup';
import { ConnectionState, Usage } from './ConnectionState';
import { isReady } from './connections';

export interface ConnectionProps {
  draft: Draft;
  provider: AiProvider;
  connection: AiConnection;
  accounts: number[];
  onChange: (update: Partial<AiConnection>) => void;
}

interface Props extends ConnectionProps {
  rank: number;
  isLast: boolean;
  health: AiHealth | undefined;
  onMove: (step: 1 | -1) => void;
  onRemove: () => void;
}

/** One AI in the list: its place, its state, and behind a click how it is connected. */
export function ConnectionCard(props: Props): ReactElement {
  const { draft, provider, connection, rank, isLast, health, onMove, onRemove } = props;
  const { model, account, light, enabled } = connection;
  const ready = isReady(connection, provider, draft);
  const [open, setOpen] = useState(!ready || !model);
  const name = provider.id === 'custom' ? t('Your own') : provider.name;
  return (
    <motion.li
      layout
      className={cn('rounded-lg border bg-background', !enabled && 'opacity-60')}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
          {rank}
        </span>
        <AiLogo id={provider.id} className="size-6 shrink-0" />
        <span className="grid min-w-0 flex-1 basis-40 leading-tight">
          <b className="truncate text-sm font-medium">
            {name}
            {account > 1 && ` ${t('account {n}', { n: account })}`}
          </b>
          <span className="truncate text-xs text-muted-foreground">{model || '–'}</span>
        </span>
        {light && (
          <Feather
            role="img"
            aria-label={t('For light work')}
            className="size-4 text-primary"
          />
        )}
        <Usage health={health} />
        <ConnectionState isReady={ready} hasModel={Boolean(model)} health={health} />
        <span className="flex">
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={rank === 1}
            aria-label={t('Move {name} up', { name })}
            onClick={() => onMove(-1)}
          >
            <ArrowUp />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={isLast}
            aria-label={t('Move {name} down', { name })}
            onClick={() => onMove(1)}
          >
            <ArrowDown />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t('Remove {name}', { name })}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-expanded={open}
            aria-label={t('Set up {name}', { name })}
            onClick={() => setOpen(!open)}
          >
            <ChevronDown className={cn('transition-transform', open && 'rotate-180')} />
          </Button>
        </span>
      </div>
      {open && <ConnectionSetup {...props} />}
    </motion.li>
  );
}
