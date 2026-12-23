import { Pencil, Plus } from 'lucide-react';
import { type ReactElement, type ReactNode, type Ref, useRef, useState } from 'react';

import { Choice } from '@/components/Choice';
import { Note } from '@/components/Note';
import { agentName } from '@/components/team/look';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { FREE } from './room/seats';
import { Speech } from './room/Speech';
import { useDiscussion } from './room/useDiscussion';
import { useStage } from './room/useStage';
import { ZoomButtons } from './room/ZoomButtons';
import { isInRoom, SayBar } from './SayBar';
import { MOST_AGENTS, useMemberDialog } from './useMemberDialog';

const Flat = (): ReactElement => (
  <div className="p-3">
    <Note tone="warn">
      {t(
        'This browser cannot draw the room in 3D. The conversation beside it says the same.',
      )}
    </Note>
  </div>
);

/** Over the chair that nobody has yet. */
const FreeChair = ({
  ref,
  onAdd,
}: {
  ref: Ref<HTMLDivElement>;
  onAdd: () => void;
}): ReactElement => (
  <div ref={ref} className="invisible absolute top-0 left-0 w-max">
    <Button
      size="sm"
      variant="outline"
      aria-label={t('Add an agent')}
      className="rounded-full bg-popover/85"
      onClick={onAdd}
    >
      <Plus /> <span className="hidden @2xl:inline">{t('Add an agent')}</span>
    </Button>
  </div>
);

interface BarProps {
  markets: string[];
  market: string;
  onPick: (market: string) => void;
  children: ReactNode;
}

const Bar = ({ markets, market, onPick, children }: BarProps): ReactElement => (
  <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center gap-2">
    {markets.length > 1 && (
      <Choice
        label={t('Market')}
        options={[
          ['', t('Follow')],
          ...markets.map((name): [string, string] => [name, name]),
        ]}
        value={market}
        onPick={onPick}
      />
    )}
    {children}
  </div>
);

/** The agents around a table. It shows exactly what the bot reports, nothing is staged. */
export function RoomPanel(): ReactElement {
  const host = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const talk = useDiscussion(picked, isInRoom.use());
  const { members = [], people } = talk;
  const { dialog, edit, add } = useMemberDialog(members);
  const hasRoom = members.length > 0 && members.length < MOST_AGENTS;
  const guests = people.map(({ id, role, look }) => ({ id, role, look }));
  if (hasRoom) guests.push({ id: FREE, role: 'second', look: 0 });
  const { labels, hasFailed, zoom, reset } = useStage(host, guests, talk.scenery);
  const chosen = members.find(({ id }) => id === picked);

  const labelOf =
    (id: string) =>
    (label: HTMLElement | null): void => {
      if (label) labels.current.set(id, label);
      else labels.current.delete(id);
    };

  return (
    <div className="@container relative h-full min-h-80 overflow-hidden" ref={host}>
      {hasFailed && <Flat />}
      {!hasFailed &&
        people.map((step) => (
          <Speech
            key={step.id}
            ref={labelOf(step.id)}
            step={step}
            isSpeaking={step.id === talk.speaker}
            onPick={() => setPicked(picked === step.id ? null : step.id)}
          />
        ))}
      {hasRoom && !hasFailed && <FreeChair ref={labelOf(FREE)} onAdd={add} />}
      {!hasFailed && (
        <ZoomButtons
          onZoom={zoom}
          onReset={() => {
            setPicked(null);
            reset();
          }}
        />
      )}
      <Bar markets={talk.markets} market={talk.market} onPick={talk.setMarket}>
        {chosen && (
          <Button size="sm" variant="outline" onClick={() => edit(chosen)}>
            <Pencil /> {t('Change {name}', { name: agentName(chosen.name) })}
          </Button>
        )}
        <SayBar symbol={talk.symbol} />
      </Bar>
      {dialog}
    </div>
  );
}
