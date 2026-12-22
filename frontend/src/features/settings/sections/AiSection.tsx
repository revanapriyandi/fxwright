import { BookOpenText, Brain, GraduationCap, Link2, ShieldCheck } from 'lucide-react';
import type { ReactElement } from 'react';
import { NavLink, Route, Routes } from 'react-router';

import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { Across } from '../Group';
import type { Section, SectionProps } from '../types';
import { Connections } from './ai/Connections';
import { DecisionPart } from './ai/DecisionPart';
import { GuardPart } from './ai/GuardPart';
import { ModelPart } from './ai/ModelPart';
import { PlaybookPart } from './ai/PlaybookPart';

const PARTS: Section[] = [
  { path: '', name: t('Connections'), Icon: Link2, View: Connections },
  { path: 'decision', name: t('Decisions'), Icon: Brain, View: DecisionPart },
  { path: 'playbook', name: t('Playbook'), Icon: BookOpenText, View: PlaybookPart },
  { path: 'guard', name: t('Checks before a trade'), Icon: ShieldCheck, View: GuardPart },
  { path: 'model', name: t('Own model'), Icon: GraduationCap, View: ModelPart },
];

const LOOK =
  'flex h-8 items-center gap-2 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-4';

/** Everything about AI, one part at a time. */
export const AiSection = (props: SectionProps): ReactElement => (
  <>
    <Across>
      <nav aria-label={t('AI')} className="overflow-x-auto rounded-lg border bg-card p-1">
        <ul className="flex gap-1">
          {PARTS.map(({ path, name, Icon }) => (
            <li key={path}>
              <NavLink
                end
                to={path ? `/settings/ai/${path}` : '/settings/ai'}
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
    </Across>
    <Routes>
      {PARTS.map(({ path, View }) => (
        <Route key={path} path={path} element={<View {...props} />} />
      ))}
    </Routes>
  </>
);
