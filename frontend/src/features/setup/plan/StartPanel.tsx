import { Play, Send, ShieldAlert } from 'lucide-react';
import type { ReactElement } from 'react';

import { ActionButton } from '@/components/ActionButton';
import { PERMISSIONS } from '@/components/agent/permissions';
import { DraftFields } from '@/components/forms/DraftField';
import { TELEGRAM } from '@/components/forms/fields/telegram';
import { Switch } from '@/components/forms/Switch';
import { TelegramHelp } from '@/components/forms/TelegramHelp';
import { InstallDialog } from '@/components/install/InstallDialog';
import { useInstall } from '@/components/install/useInstall';
import { Note } from '@/components/Note';
import { formatMoney, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

import { Block } from '../Block';
import { Fold } from '../Fold';
import type { Setup } from '../types';

function messagesProblem({ draft }: Setup): string | null {
  const given = TELEGRAM.filter(({ path }) => draft.hasSecret(path)).length;
  return given === 1 ? t('Telegram needs both the token and the chat ID.') : null;
}

/** The figures that matter more than any strategy. */
function Limits({ setup }: { setup: Setup }): ReactElement {
  const { draft, equity, currency, practice, isReal } = setup;
  const risk = draft.values.risk as Record<string, number>;
  const may = PERMISSIONS.find(({ id }) => id === draft.get('agent.permission'));
  const rows: [name: string, pct: number][] = [
    [t('per trade'), risk.risk_per_trade_pct],
    [t('per day'), risk.max_daily_loss_pct],
    [t('in total, then it stops'), risk.max_drawdown_pct],
  ];
  const kind = isReal ? t('Real money') : practice ? t('Practice money') : t('Demo');
  return (
    <Block Icon={ShieldAlert} title={t('The most it can lose')}>
      <dl className="divide-y text-sm">
        {rows.map(([name, pct]) => (
          <div key={name} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="font-semibold">
              {formatMoney((equity * pct) / 100, currency)}{' '}
              <small className="font-normal text-muted-foreground">
                {formatPercent(pct)}
              </small>
            </dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-muted-foreground">{t('Account')}</dt>
          <dd className="font-medium">
            {kind}, {formatMoney(equity, currency)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-muted-foreground">{t('The AI')}</dt>
          <dd className="font-medium">{may?.name}</dd>
        </div>
      </dl>
    </Block>
  );
}

/** What it can cost, and the button that starts it. Stays in sight beside the plan. */
export function StartPanel({ setup }: { setup: Setup }): ReactElement {
  const { draft, settings, autostart, planning, isReal, practice } = setup;
  const install = useInstall(setup.done);
  const problem = messagesProblem(setup);
  const start = (): void =>
    void install.start({
      values: draft.values,
      secrets: draft.secrets,
      rules: planning.rules,
      isReal,
      autostart: settings.autostart === null ? null : autostart,
    });
  return (
    <div className="grid gap-4 lg:sticky lg:top-20">
      <Limits setup={setup} />
      {isReal && (
        <Note tone="warn">
          {t('This is a real account. You confirm it once more before anything starts.')}
        </Note>
      )}
      {settings.autostart !== null && (
        <div data-rows className="rounded-xl border bg-card px-5 py-1">
          <Switch
            label={t('Start together with Windows')}
            help={t('Keeps it running around the clock, also after an update.')}
            on={autostart}
            onChange={setup.setAutostart}
          />
        </div>
      )}
      <Fold Icon={Send} title={t('Messages on Telegram')} note={t('optional')}>
        <TelegramHelp />
        <DraftFields draft={draft} fields={TELEGRAM} />
      </Fold>
      {problem && <Note tone="bad">{problem}</Note>}
      <InstallDialog install={install} />
      <ActionButton
        size="lg"
        className="h-12 w-full text-base"
        busy={install.busy}
        disabled={Boolean(problem)}
        onClick={start}
      >
        <Play /> {practice ? t('Start practising') : t('Start the AI')}
      </ActionButton>
    </div>
  );
}
