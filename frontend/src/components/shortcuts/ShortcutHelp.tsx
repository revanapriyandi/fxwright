import type { ReactElement } from 'react';

import { Switch } from '@/components/forms/Switch';
import { Kbd } from '@/components/ui/kbd';
import { t } from '@/lib/i18n';

import { lettersOn, useAllShortcuts } from './registry';

/** Every shortcut that works on this page. */
export function ShortcutHelp(): ReactElement {
  const all = useAllShortcuts();
  const isOn = lettersOn.use();
  const groups = [...new Set(all.map(({ group }) => group))];
  return (
    <div className="grid gap-4">
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {groups.map((group) => (
          <section key={group} aria-label={group} className="grid content-start gap-1">
            <h3 className="text-sm font-semibold">{group}</h3>
            <dl className="grid divide-y text-sm">
              {all
                .filter((one) => one.group === group)
                .map(({ keys, text }) => (
                  <div key={keys} className="flex items-center justify-between py-1.5">
                    <dt className="text-muted-foreground">{text}</dt>
                    <dd className="flex gap-1">
                      {keys.split(' ').map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
            </dl>
          </section>
        ))}
      </div>
      <Switch
        label={t('Shortcuts with a single key')}
        on={isOn}
        onChange={(on) => lettersOn.set(on)}
      />
    </div>
  );
}
