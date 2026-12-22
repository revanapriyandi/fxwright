import { Clock, MonitorSmartphone, Palette } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import type { ReactElement, ReactNode } from 'react';
import { toast } from 'sonner';

import { post } from '@/api/client';
import type { Settings } from '@/api/types';
import { Choice } from '@/components/Choice';
import { DraftField } from '@/components/forms/DraftField';
import { Switch } from '@/components/forms/Switch';
import type { Field } from '@/components/forms/types';
import { lang, LANGUAGES, setLang, t } from '@/lib/i18n';

import { Group } from '../Group';
import type { SectionProps } from '../types';

const PASSWORD: Field = {
  path: 'FXWRIGHT_WEB_PASSWORD',
  label: t('Password for this interface'),
  help: t(
    'Needed before other devices, such as your phone, may open it. At least 12 characters.',
  ),
  kind: 'secret',
  optional: true,
};

type Theme = 'dark' | 'light' | 'system';

const THEMES: [Theme, string][] = [
  ['dark', t('Dark')],
  ['light', t('Light')],
  ['system', t('Like the device')],
];

function Autostart({ on }: { on: boolean }): ReactElement {
  const queries = useQueryClient();
  const change = useMutation({
    mutationFn: (enable: boolean) =>
      post<Pick<Settings, 'autostart'>>('autostart', { enable }),
    onSuccess: ({ autostart }) =>
      queries.setQueryData<Settings>(['settings'], (old) => old && { ...old, autostart }),
    onError: (error) => toast.error(error.message),
  });
  return (
    <Switch
      path="service.poll_seconds"
      label={t('Start together with Windows')}
      help={t('FXWright opens in the background and continues an AI that was running.')}
      on={on}
      onChange={(next) => change.mutate(next)}
    />
  );
}

const Line = ({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}): ReactElement => (
  <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-medium">
    {name}
    {children}
  </div>
);

export function AccessSection({ draft, settings }: SectionProps): ReactElement {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <Group title={t('Display')} Icon={Palette}>
        <Line name={t('Colours')}>
          <Choice
            label={t('Colours')}
            options={THEMES}
            value={theme as Theme}
            onPick={setTheme}
          />
        </Line>
        <Line name={t('Language')}>
          <Choice
            label={t('Language')}
            options={LANGUAGES}
            value={lang}
            onPick={setLang}
          />
        </Line>
      </Group>
      {settings.autostart !== null && (
        <Group title={t('Around the clock')} Icon={Clock}>
          <Autostart on={settings.autostart} />
        </Group>
      )}
      <Group
        title={t('Other devices')}
        Icon={MonitorSmartphone}
        hint={t(
          'Then start FXWright with --host 0.0.0.0. Use it only in a network you trust, or through a private tunnel such as Tailscale.',
        )}
      >
        <DraftField draft={draft} field={PASSWORD} />
      </Group>
    </>
  );
}
