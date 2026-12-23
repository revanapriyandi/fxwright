import { ChartLine } from 'lucide-react';
import type { ReactElement } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';

import { useTeam } from '@/api/team';
import type { AgentRecord, Paired } from '@/api/types/team';
import { Scroll } from '@/components/desk/Scroll';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { StatusBadge, type Tone } from '@/components/StatusBadge';
import { agentName } from '@/components/team/look';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { formatR } from '@/lib/format';
import { t } from '@/lib/i18n';

const VERDICTS: Record<Paired['verdict'], [Tone, string]> = {
  better: ['good', t('Better')],
  worse: ['bad', t('Worse')],
  unclear: ['off', t('No clear difference')],
  'too few': ['off', t('Too early to tell')],
};

const colorOf = (i: number): string => `var(--series-${(i % 8) + 1})`;

/** One virtual account per agent: the sum of everything it would have done. */
function Curves({ agents }: { agents: AgentRecord[] }): ReactElement {
  const most = Math.max(...agents.map(({ curve }) => curve.length));
  const rows = Array.from({ length: most }, (_, i) => ({
    n: i + 1,
    ...Object.fromEntries(agents.map(({ id, curve }) => [id, curve[i] ?? null])),
  }));
  const config: ChartConfig = Object.fromEntries(
    agents.map(({ id, name }, i) => [id, { label: agentName(name), color: colorOf(i) }]),
  );
  return (
    <ChartContainer config={config} className="aspect-auto h-52 w-full">
      <LineChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="n" tickLine={false} axisLine={false} />
        <YAxis width={44} tickLine={false} axisLine={false} tickFormatter={formatR} />
        <ChartTooltip content={<ChartTooltipContent hideLabel />} />
        {agents.map(({ id }, i) => (
          <Line
            key={id}
            dataKey={id}
            type="linear"
            dot={false}
            strokeWidth={2}
            stroke={colorOf(i)}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}

function Row({
  agent,
  color,
  enough,
}: {
  agent: AgentRecord;
  color: string;
  enough: number;
}): ReactElement {
  const { against_lead: found } = agent;
  const [tone, text] = found ? VERDICTS[found.verdict] : ['good' as Tone, t('Decides')];
  return (
    <li className="grid gap-1 border-t py-2.5 text-sm">
      <span className="flex items-center gap-2">
        <i aria-hidden className="h-0.5 w-4 rounded" style={{ background: color }} />
        <b className="min-w-0 flex-1 truncate font-medium">{agentName(agent.name)}</b>
        <StatusBadge tone={tone} text={text} />
      </span>
      {found && (
        <span className="text-xs text-muted-foreground">
          {t('{diff} per decision ({low} to {high}), {n} of {all} different decisions', {
            diff: formatR(found.mean),
            low: formatR(found.low),
            high: formatR(found.high),
            n: found.differing,
            all: enough,
          })}
        </span>
      )}
    </li>
  );
}

/** Every agent against the one that decides, at the same bars and with the same costs. */
export function ComparePanel(): ReactElement {
  const team = useTeam();
  return (
    <Loaded query={team}>
      {({ members, enough, closed_early }) => {
        const agents = members.filter(({ role }) => role !== 'research');
        if (!agents.some(({ curve }) => curve.length)) {
          return (
            <Nothing Icon={ChartLine} title={t('Nothing to compare yet')}>
              {t('It fills up as the prices settle what each agent would have done.')}
            </Nothing>
          );
        }
        return (
          <Scroll className="grid content-start gap-2">
            <h3 className="flex items-center gap-1 text-sm font-semibold">
              {t('What each agent would have made')}
              <HelpTip
                about={t('What each agent would have made')}
                text={t(
                  'In multiples of the risk, with the spread, also for trades that never happened. Below {n} different decisions chance alone can explain the gap.',
                  { n: enough },
                )}
              />
            </h3>
            <Curves agents={agents} />
            <ul>
              {agents.map((agent, i) => (
                <Row key={agent.id} agent={agent} color={colorOf(i)} enough={enough} />
              ))}
            </ul>
            {closed_early.mean_r !== null && (
              <p className="border-t pt-2.5 text-xs text-muted-foreground">
                {t(
                  '{n} trades were closed early. Kept to the plan they would have made {r} more on average.',
                  { n: closed_early.trades, r: formatR(closed_early.mean_r) },
                )}
              </p>
            )}
          </Scroll>
        );
      }}
    </Loaded>
  );
}
