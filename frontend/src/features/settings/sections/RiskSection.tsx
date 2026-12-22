import { Calculator, Repeat, ShieldAlert } from 'lucide-react';
import type { ReactElement } from 'react';

import { LOSS_LIMITS, TRADE_LIMITS } from '@/components/forms/fields/risk';
import { RiskInMoney } from '@/components/risk/RiskInMoney';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/format';
import { t } from '@/lib/i18n';
import { profileLabel } from '@/lib/names';

import { FieldGroup } from '../FieldGroup';
import { Group } from '../Group';
import type { SectionProps } from '../types';

export function RiskSection({ draft, settings }: SectionProps): ReactElement {
  const { beat } = useStatus();
  const { equity = 1000, currency = '' } = beat;
  const use = (name: string): void =>
    draft.set('risk', { ...(draft.values.risk as object), ...settings.profiles[name] });
  return (
    <>
      <FieldGroup
        title={t('Losses')}
        Icon={ShieldAlert}
        hint={t(
          'These guards are always on. You can move them, but not switch them off.',
        )}
        draft={draft}
        fields={LOSS_LIMITS}
      >
        <div
          role="group"
          aria-label={t('Presets')}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <span className="text-muted-foreground">{t('Presets')}</span>
          {Object.keys(settings.profiles).map((name) => (
            <Button key={name} variant="outline" size="sm" onClick={() => use(name)}>
              {profileLabel(name).name}
            </Button>
          ))}
        </div>
      </FieldGroup>
      <Group
        title={t('With {money} this means', { money: formatMoney(equity, currency) })}
        Icon={Calculator}
      >
        <RiskInMoney
          risk={draft.values.risk as Record<string, number>}
          equity={equity}
          currency={currency}
        />
      </Group>
      <FieldGroup
        title={t('Number and time of trades')}
        Icon={Repeat}
        draft={draft}
        fields={TRADE_LIMITS}
      />
    </>
  );
}
