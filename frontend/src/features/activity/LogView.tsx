import { ScrollText } from 'lucide-react';
import type { ReactElement } from 'react';

import { useLog } from '@/api/queries';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { t } from '@/lib/i18n';

/** For troubleshooting. The newest line is on top. */
export function LogView(): ReactElement {
  const log = useLog();
  return (
    <Loaded query={log}>
      {(lines) =>
        lines.length ? (
          <pre
            // Focusable, so the keyboard can scroll it.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            aria-label={t('Log')}
            className="h-full overflow-auto p-3 font-mono text-[0.7rem] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {lines.toReversed().join('\n')}
          </pre>
        ) : (
          <Nothing Icon={ScrollText} title={t('The log is empty')} />
        )
      }
    </Loaded>
  );
}
