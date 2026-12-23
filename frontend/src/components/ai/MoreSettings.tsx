import { ChevronDown } from 'lucide-react';
import type { ReactElement } from 'react';

import { FieldLayout } from '@/components/forms/FieldLayout';
import { Select } from '@/components/forms/Select';
import { Switch } from '@/components/forms/Switch';
import { t } from '@/lib/i18n';

import type { ConnectionProps } from './ConnectionPanel';

/** What most owners never need. */
export function MoreSettings({
  provider,
  connection,
  accounts,
  onChange,
}: ConnectionProps): ReactElement {
  const { account, light, enabled } = connection;
  return (
    <details className="group border-t">
      <summary className="flex cursor-pointer list-none items-center gap-2 pt-4 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronDown
          aria-hidden
          className="size-4 transition-transform group-open:rotate-180"
        />
        {t('More settings')}
      </summary>
      <div data-rows className="divide-y pt-2 *:py-2.5">
        {accounts.length > 1 && (
          <FieldLayout path="account" label={t('Account')}>
            {(control) => (
              <Select
                options={accounts.map((n) => [
                  String(n),
                  provider.accounts.includes(n)
                    ? t('Account {n}', { n })
                    : t('Account {n}, new', { n }),
                ])}
                value={String(account)}
                onPick={(n) => onChange({ account: Number(n) })}
                {...control}
              />
            )}
          </FieldLayout>
        )}
        <Switch
          path="ai.light"
          label={t('For light work first')}
          help={t(
            'Summaries, explanations and lessons go here first, which keeps the limit of the others free for trades.',
          )}
          on={light}
          onChange={(on) => onChange({ light: on })}
        />
        <Switch
          path="ai.enabled"
          label={t('Switched on')}
          on={enabled}
          onChange={(on) => onChange({ enabled: on })}
        />
      </div>
    </details>
  );
}
