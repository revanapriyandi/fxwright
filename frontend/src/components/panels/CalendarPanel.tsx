import { CalendarOff } from 'lucide-react';
import { type ReactElement, useMemo, useState } from 'react';

import { useEvents } from '@/api/queries';
import type { Events, NewsEvent } from '@/api/types';
import { PanelBar, PanelBody } from '@/components/desk/PanelBar';
import { Choice } from '@/components/Choice';
import { useDetail } from '@/components/detail/context';
import { EventDetail } from '@/components/detail/EventDetail';
import { Loaded } from '@/components/Loaded';
import { Note } from '@/components/Note';
import { Nothing } from '@/components/Nothing';
import { useStatus } from '@/components/status';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { formatRelative, formatWeekday, formatMoment } from '@/lib/format';
import { t } from '@/lib/i18n';
import { IMPACTS } from '@/lib/impacts';
import { markEvent } from '@/lib/marks';
import { cn } from '@/lib/utils';

type View = 'all' | 'coming' | 'mine';

const VIEWS: [View, string][] = [
  ['all', t('All')],
  ['coming', t('Still to come')],
  ['mine', t('My markets')],
];

const COLUMNS: Column<NewsEvent>[] = [
  { title: t('Time'), cell: ({ time }) => formatMoment(time), sortBy: (x) => x.time },
  {
    title: t('Currency'),
    cell: ({ currency }) => <b>{currency}</b>,
    sortBy: (x) => x.currency,
  },
  {
    title: t('Impact'),
    cell: ({ impact }) => (
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden className={cn('size-2 rounded-full', IMPACTS[impact].dot)} />
        {IMPACTS[impact].name}
      </span>
    ),
    sortBy: ({ impact }) => IMPACTS[impact].rank,
  },
  { title: t('Event'), wide: true, cell: ({ title }) => title },
  {
    from: 'lg',
    title: t('Forecast'),
    numeric: true,
    cell: ({ forecast }) => forecast || '–',
  },
  {
    from: 'lg',
    title: t('Before'),
    numeric: true,
    cell: ({ previous }) => previous || '–',
  },
];

function filter({ events }: Events, view: View, now: number): NewsEvent[] {
  if (view === 'mine') return events.filter(({ mine }) => mine);
  return view === 'coming' ? events.filter(({ time }) => time >= now) : events;
}

function Week({ data }: { data: Events }): ReactElement {
  const { now } = useStatus();
  const about = Math.floor(now / 600) * 600; // ten minutes are exact enough for a week
  const [view, setView] = useState<View>('all');
  const show = useDetail();
  const rows = useMemo(
    () => filter(data, view, about).toSorted((a, b) => a.time - b.time),
    [data, view, about],
  );
  return (
    <PanelBody
      bar={
        <PanelBar className="text-muted-foreground">
          <Choice label={t('Events')} options={VIEWS} value={view} onPick={setView} />
          {data.enabled
            ? t(
                'No new trades from {before} minutes before until {after} minutes after marked events.',
                {
                  before: data.before,
                  after: data.after,
                },
              )
            : t('The news filter is switched off')}
        </PanelBar>
      }
    >
      <DataTable
        caption={t('Economic calendar')}
        columns={COLUMNS}
        rows={rows}
        rowKey={({ time, currency, title }) => `${time}-${currency}-${title}`}
        mark={markEvent}
        onOpen={(event) =>
          show({
            title: event.title,
            about: `${formatWeekday(event.time)}, ${formatRelative(event.time - now)}`,
            body: <EventDetail event={event} calendar={data} />,
            ai: { topic: 'event', facts: event },
          })
        }
      />
    </PanelBody>
  );
}

/** All events of the week. The ones that keep the bot out are marked. */
export function CalendarPanel(): ReactElement {
  const events = useEvents();
  return (
    <Loaded query={events}>
      {(data) => {
        if (!data.available) {
          return (
            <div className="p-3">
              <Note tone="warn">
                {t(
                  'The calendar could not be loaded. The AI follows your setting for this case.',
                )}
              </Note>
            </div>
          );
        }
        return data.events.length ? (
          <Week data={data} />
        ) : (
          <Nothing Icon={CalendarOff} title={t('No events this week')} />
        );
      }}
    </Loaded>
  );
}
