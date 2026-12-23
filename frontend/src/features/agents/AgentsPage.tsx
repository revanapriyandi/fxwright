import type { ReactElement } from 'react';

import { useTeam } from '@/api/team';
import { InsightButton } from '@/components/ai/InsightButton';
import { Desk } from '@/components/desk/Desk';
import { column, type DeskNode, type DeskTab, row, tabs } from '@/components/desk/types';
import { Page } from '@/components/Page';
import { t } from '@/lib/i18n';

import { ComparePanel } from './ComparePanel';
import { DecideButton } from './DecideButton';
import { IncidentsPanel } from './IncidentsPanel';
import { LivePanel } from './LivePanel';
import { MapPanel } from './MapPanel';
import { RoomPanel } from './RoomPanel';
import { TeamPanel } from './TeamPanel';

const PANELS: DeskTab[] = [
  { id: 'room', title: t('Meeting room'), View: RoomPanel, height: 'h-[34rem]' },
  { id: 'live', title: t('Conversation'), View: LivePanel, height: 'h-[34rem]' },
  { id: 'map', title: t('Decision map'), View: MapPanel, height: 'h-[40rem]' },
  { id: 'team', title: t('Team'), View: TeamPanel, height: 'h-[34rem]' },
  { id: 'compare', title: t('Comparison'), View: ComparePanel, height: 'h-[30rem]' },
  { id: 'incidents', title: t('Unexpected'), View: IncidentsPanel, height: 'h-96' },
];

const LAYOUT: DeskNode = row([
  column([tabs(['room', 'map', 'compare', 'incidents'])], 66),
  column([tabs(['live'], { size: 55 }), tabs(['team'])]),
]);

/** The agents: what they do right now, how a decision came about, and who is on the team. */
export default function AgentsPage(): ReactElement {
  const { data } = useTeam();
  return (
    <Page
      title={t('Agents')}
      tools={
        <div className="flex items-center gap-2">
          <DecideButton />
          <InsightButton
            title={t('Agents')}
            about={() => ({ topic: 'agents', facts: data ?? {} })}
          />
        </div>
      }
      fill
    >
      <Desk id="agents" tabs={PANELS} layout={LAYOUT} />
    </Page>
  );
}
