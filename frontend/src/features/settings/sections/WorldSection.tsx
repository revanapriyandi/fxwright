import { Globe, Newspaper } from 'lucide-react';
import type { ReactElement } from 'react';

import { NEWS, NEWS_PAUSE, WORLD } from '@/components/forms/fields/advisors';
import { t } from '@/lib/i18n';

import { FieldGroup } from '../FieldGroup';
import type { SectionProps } from '../types';

/** What happens outside the chart: news, fear and interest rates. */
export const WorldSection = ({ draft }: SectionProps): ReactElement => (
  <>
    <FieldGroup
      title={t('News')}
      Icon={Newspaper}
      draft={draft}
      fields={draft.get('brain.news.style') === 'avoid' ? [...NEWS, ...NEWS_PAUSE] : NEWS}
    />
    <FieldGroup title={t('World mood')} Icon={Globe} draft={draft} fields={WORLD} />
  </>
);
