import {
  Banknote,
  Bot,
  type LucideIcon,
  PlugZap,
  ShieldQuestion,
  Siren,
  UserRound,
  Zap,
} from 'lucide-react';
import type { ReactElement } from 'react';

import { useTeam } from '@/api/team';
import { Scroll } from '@/components/desk/Scroll';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { formatMoment } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

const ICONS: Partial<Record<string, LucideIcon>> = {
  owner: UserRound,
  cash: Banknote,
  margin: Banknote,
  jump: Zap,
  connection: PlugZap,
  ai: Bot,
  bench: Bot,
  'lost reply': ShieldQuestion,
};

/** What nobody had planned, and what was done about it without asking. */
export function IncidentsPanel(): ReactElement {
  const team = useTeam();
  return (
    <Loaded query={team}>
      {({ incidents }) =>
        incidents.length ? (
          <Scroll>
            <ol className="grid gap-4">
              {incidents.map(({ time, kind, symbol, what, did }) => {
                const Icon = ICONS[kind] ?? Siren;
                return (
                  <li
                    key={`${time}-${what}`}
                    className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2.5 text-sm"
                  >
                    <span className="grid size-7 place-items-center rounded-lg border text-warn">
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <div>
                      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <b className="font-medium">
                          {symbol} {tx(what)}
                        </b>
                        <span className="text-xs text-muted-foreground">
                          {formatMoment(time)}
                        </span>
                      </p>
                      <p className="text-muted-foreground">{tx(did)}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Scroll>
        ) : (
          <Nothing Icon={Siren} title={t('Nothing unexpected so far')}>
            {t(
              'Trades you open by hand, jumps, lost replies and silent AIs are listed here, with what was done.',
            )}
          </Nothing>
        )
      }
    </Loaded>
  );
}
