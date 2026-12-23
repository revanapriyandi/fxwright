import type { ReactElement } from 'react';

import type { AiProvider } from '@/api/types';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { AiLogo } from './AiLogo';
import { nameOf, signsIn } from './connections';
import { REASONS } from './providers';

interface Props {
  all: AiProvider[];
  onPick: (provider: AiProvider) => void;
  /** Only logos and names, beside something more important. */
  isSmall?: boolean;
}

type TileProps = Omit<Props, 'all'> & { one: AiProvider };

const Tile = ({ one, onPick, isSmall }: TileProps): ReactElement => (
  <li>
    <button
      type="button"
      onClick={() => onPick(one)}
      className={cn(
        'flex w-full items-center rounded-lg border text-left outline-none transition-colors hover:border-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring',
        isSmall ? 'gap-2 p-2' : 'gap-3 bg-card p-3',
      )}
    >
      <AiLogo id={one.id} className={cn('shrink-0', isSmall ? 'size-4' : 'size-6')} />
      <span className="grid min-w-0 leading-tight">
        <b className={cn('truncate font-medium', isSmall ? 'text-xs' : 'text-sm')}>
          {nameOf(one)}
        </b>
        {!isSmall && (
          <small className="truncate text-xs text-muted-foreground">
            {REASONS[one.id]}
          </small>
        )}
      </span>
    </button>
  </li>
);

const needsKey = (one: AiProvider): boolean =>
  !signsIn(one, 1) && Boolean(one.key) && one.id !== 'custom';

/** Every AI the program can use. The ones that need no key come first. */
export function ProviderGrid({ all, onPick, isSmall }: Props): ReactElement {
  if (isSmall) {
    return (
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2">
        {all.map((one) => (
          <Tile key={one.id} one={one} onPick={onPick} isSmall />
        ))}
      </ul>
    );
  }
  const groups = [
    {
      title: t('Sign in with an account you have'),
      found: all.filter((one) => signsIn(one, 1)),
    },
    { title: t('With an API key'), found: all.filter(needsKey) },
    {
      title: t('On your own computer'),
      found: all.filter((one) => !signsIn(one, 1) && !needsKey(one)),
    },
  ];
  return (
    <div className="grid gap-6">
      {groups.map(({ title, found }) => (
        <section key={title} aria-label={title} className="grid gap-2.5">
          <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
          <ul className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,14rem),1fr))]">
            {found.map((one) => (
              <Tile key={one.id} one={one} onPick={onPick} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
