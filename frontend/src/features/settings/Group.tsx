import type { LucideIcon } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

import { HelpTip } from '@/components/HelpTip';
import { Panel } from '@/components/Panel';

interface Props {
  title: string;
  Icon?: LucideIcon;
  /** A logo in place of the icon. */
  logo?: ReactNode;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}

/** A block of settings. Each child is a line: its name on the left, the control on the right. */
export function Group(props: Props): ReactElement {
  const { title, Icon, logo, hint, action, children } = props;
  return (
    <Panel label={title} className="mb-2 break-inside-avoid">
      <header className="flex min-h-10 flex-wrap items-center gap-2.5 pb-3">
        {(Icon ?? logo) && (
          <span className="text-muted-foreground">
            {logo ?? (Icon && <Icon aria-hidden className="size-4.5" />)}
          </span>
        )}
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint && <HelpTip about={title} text={hint} />}
        {action && <span className="ml-auto">{action}</span>}
      </header>
      <div data-rows className="divide-y border-t *:py-3 *:last:pb-0">
        {children}
      </div>
    </Panel>
  );
}

/** Runs over the full width, above or between the blocks. */
export const Across = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="mb-2 grid gap-2 *:mb-0 [column-span:all]">{children}</div>
);
