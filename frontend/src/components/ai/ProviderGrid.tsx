import { Check } from 'lucide-react';
import type { ReactElement } from 'react';

import type { AiProvider } from '@/api/types';
import { t } from '@/lib/i18n';

import { AiLogo } from './AiLogo';
import { REASONS } from './providers';

interface Props {
  all: AiProvider[];
  onPick: (provider: AiProvider) => void;
}

/** Every AI the program can use, by its logo. A check mark shows which can answer now. */
export const ProviderGrid = ({ all, onPick }: Props): ReactElement => (
  <ul className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,11.5rem),1fr))]">
    {all.map((one) => (
      <li key={one.id}>
        <button
          type="button"
          onClick={() => onPick(one)}
          className="relative flex w-full items-center gap-3 rounded-lg border p-2.5 text-left outline-none transition-colors hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-md border bg-background">
            <AiLogo id={one.id} />
          </span>
          <span className="grid min-w-0 text-sm leading-tight">
            <b className="truncate font-medium">
              {one.id === 'custom' ? t('Your own') : one.name}
            </b>
            <small className="truncate text-xs text-muted-foreground">
              {REASONS[one.id]}
            </small>
          </span>
          {one.accounts.length > 0 && (
            <Check
              role="img"
              aria-label={t('Connected')}
              className="absolute top-1.5 right-1.5 size-3.5 text-up"
              strokeWidth={3}
            />
          )}
        </button>
      </li>
    ))}
  </ul>
);
