import type { ReactElement } from 'react';

import { useSettings } from '@/api/queries';
import { InsightButton } from '@/components/ai/InsightButton';
import { Loaded } from '@/components/Loaded';
import { Page } from '@/components/Page';
import { t } from '@/lib/i18n';

import { SettingsForm } from './SettingsForm';

/** Everything in config.yaml and .env, in plain words. */
export default function SettingsPage(): ReactElement {
  const settings = useSettings();
  return (
    <Page
      title={t('Settings')}
      tools={
        <InsightButton
          title={t('Settings')}
          about={() => ({ topic: 'settings', facts: settings.data?.values })}
        />
      }
    >
      <Loaded query={settings} size="h-96">
        {(data) => <SettingsForm settings={data} />}
      </Loaded>
    </Page>
  );
}
