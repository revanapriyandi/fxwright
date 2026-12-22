import { Menu } from 'lucide-react';
import type { ReactElement } from 'react';
import { NavLink, useNavigate } from 'react-router';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { PAGES } from './pages';

const SHOWN = 4; // the menu holds the rest
const LOOK = 'grid min-h-14 content-center justify-items-center gap-1 text-[0.7rem]';

/** On a phone the main pages sit where the thumb is. */
export function MobileBar(): ReactElement {
  const navigate = useNavigate();
  return (
    <nav
      aria-label={t('Main')}
      className="grid shrink-0 grid-cols-5 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] text-muted-foreground md:hidden"
    >
      {PAGES.slice(0, SHOWN).map(({ path, Icon, name }) => (
        <NavLink
          key={path}
          to={`/${path}`}
          end={path === ''}
          className={({ isActive }) => cn(LOOK, isActive && 'text-primary')}
        >
          <Icon aria-hidden className="size-5" />
          {name}
        </NavLink>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger className={LOOK}>
          <Menu aria-hidden className="size-5" />
          {t('Menu')}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {PAGES.slice(SHOWN).map(({ path, Icon, name }) => (
            <DropdownMenuItem
              key={path}
              className="min-h-11"
              onSelect={() => void navigate(`/${path}`)}
            >
              <Icon aria-hidden /> {name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
