import type { ReactElement } from 'react';

import type { ArticleSummary } from '@/api/types';
import { StatusBadge, type Tone } from '@/components/StatusBadge';
import { t } from '@/lib/i18n';

import { Effects } from './Effects';

const IMPORTANCE: Record<ArticleSummary['importance'], [Tone, string]> = {
  high: ['warn', t('Important for currencies today')],
  medium: ['off', t('Of some importance for currencies')],
  low: ['off', t('Hardly matters for currencies')],
};

export function SummaryBody({
  summary,
  time,
}: {
  summary: ArticleSummary;
  time: number;
}): ReactElement {
  const { gist, points, effects, importance, caution, from_teaser } = summary;
  const [tone, text] = IMPORTANCE[importance];
  return (
    <>
      <div className="justify-self-start">
        <StatusBadge tone={tone} text={text} />
      </div>
      <p className="text-base leading-relaxed font-medium">{gist}</p>
      <ul className="grid list-disc gap-1.5 pl-5 text-sm leading-relaxed marker:text-primary">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {effects.length > 0 && <Effects effects={effects} time={time} />}
      {caution && (
        <p className="border-l-2 border-warn pl-3 text-sm text-muted-foreground">
          <b className="text-foreground">{t('Keep in mind')}:</b> {caution}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {from_teaser
          ? t(
              'Written by the AI from the teaser only. It can be wrong; the original counts.',
            )
          : t('Written by the AI. It can be wrong; the original counts.')}
      </p>
    </>
  );
}
