import { Cog, Landmark, Rss } from 'lucide-react';
import type { ReactElement } from 'react';

import { BROKER_DETAILS, SERVICE, SOURCES } from '@/components/forms/fields/advanced';
import { t } from '@/lib/i18n';

import { FieldGroup } from '../FieldGroup';
import { Across } from '../Group';
import type { SectionProps } from '../types';

export const AdvancedSection = ({ draft, settings }: SectionProps): ReactElement => (
  <>
    <Across>
      <p className="px-1 text-xs wrap-anywhere text-muted-foreground">
        {t(
          'The usual values work for most people. The file behind this page is {path}.',
          {
            path: settings.path,
          },
        )}
      </p>
    </Across>
    <FieldGroup
      title={t('Broker')}
      Icon={Landmark}
      draft={draft}
      fields={BROKER_DETAILS}
    />
    <FieldGroup title={t('Operation')} Icon={Cog} draft={draft} fields={SERVICE} />
    <FieldGroup title={t('Sources')} Icon={Rss} draft={draft} fields={SOURCES} />
  </>
);
