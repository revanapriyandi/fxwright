import type { ReactElement } from 'react';
import { Link, useLocation } from 'react-router';

import { Logo } from '@/components/Logo';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { PAGES } from './pages';

const LOOK =
  'grid size-10 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-5';

/** A narrow strip of icons, so that the width belongs to the charts. */
export function Rail(): ReactElement {
  const current = useLocation().pathname.split('/')[1];
  return (
    <aside className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r bg-sidebar py-2 md:flex">
      <Link
        to="/"
        aria-label={t('FXWright, to the overview')}
        className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Logo className="size-9" />
      </Link>
      <nav aria-label={t('Main')}>
        <ul className="grid gap-1">
          {PAGES.map(({ path, Icon, name }) => (
            <li key={path}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    to={`/${path}`}
                    aria-label={name}
                    aria-current={path === current ? 'page' : undefined}
                    className={cn(
                      LOOK,
                      path === current && 'bg-primary/15 text-primary hover:text-primary',
                    )}
                  >
                    <Icon aria-hidden />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{name}</TooltipContent>
              </Tooltip>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
