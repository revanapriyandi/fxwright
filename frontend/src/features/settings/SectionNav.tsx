import type { ReactElement } from 'react';
import { NavLink } from 'react-router';

import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { SECTIONS } from './sections';

const LOOK =
  'flex h-9 items-center gap-2.5 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-4';

/** The parts of the settings: a list at the side, or a row to swipe on a phone. */
export const SectionNav = (): ReactElement => (
  <nav
    aria-label={t('Settings')}
    className="overflow-x-auto rounded-lg border bg-card p-1.5 lg:sticky lg:top-2 lg:self-start"
  >
    <ul className="flex gap-1 lg:grid">
      {SECTIONS.map(({ path, name, Icon }) => (
        <li key={path}>
          <NavLink
            to={`/settings/${path}`}
            className={({ isActive }) =>
              cn(LOOK, isActive && 'bg-primary/15 font-medium text-foreground')
            }
          >
            <Icon aria-hidden /> {name}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);
