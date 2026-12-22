import type { ReactElement } from 'react';

import type { Events, NewsEvent } from '@/api/types';
import { Definitions } from '@/components/Definitions';
import { Note } from '@/components/Note';
import { useStatus } from '@/components/status';
import { formatMoment } from '@/lib/format';
import { t } from '@/lib/i18n';
import { IMPACTS } from '@/lib/impacts';

import { Reaction } from './Reaction';

/** What an event means for the bot, and how the market took it when it is over. */
export function EventDetail({
  event,
  calendar,
}: {
  event: NewsEvent;
  calendar: Events;
}): ReactElement {
  const { time, currency, impact, forecast, previous, blocks } = event;
  const { markets, now } = useStatus();
  const touched = markets
    .map(({ symbol }) => symbol)
    .filter((name) => name.includes(currency));
  const isOver = time < now;
  return (
    <div className="grid gap-4">
      {blocks && (
        <Note tone="warn">
          {t('The AI opens nothing from {from} to {to}.', {
            from: formatMoment(time - calendar.before * 60),
            to: formatMoment(time + calendar.after * 60),
          })}
        </Note>
      )}
      <Definitions
        items={[
          [t('Currency'), currency],
          [t('Impact'), `${IMPACTS[impact].name}. ${IMPACTS[impact].text}`],
          [t('Forecast'), forecast || '–'],
          [t('Before'), previous || '–'],
          [t('Markets of the AI it touches'), touched.join(', ') || t('none')],
        ]}
      />
      {isOver && touched.length > 0 && <Reaction symbol={touched[0]} time={time} />}
    </div>
  );
}
