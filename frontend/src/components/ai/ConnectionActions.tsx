import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { ReactElement } from 'react';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import type { PanelProps } from './ConnectionPanel';
import { Usage } from './ConnectionState';

/** Its place in the order, and the way out. */
export function ConnectionActions(props: PanelProps & { name: string }): ReactElement {
  const { name, isFirst, isLast, health, onMove, onRemove } = props;
  return (
    <span className="flex items-center">
      <Usage health={health} />
      {!(isFirst && isLast) && (
        <>
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={isFirst}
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
        </>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={t('Remove {name}', { name })}
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </span>
  );
}
