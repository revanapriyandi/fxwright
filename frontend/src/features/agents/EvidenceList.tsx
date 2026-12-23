import { TriangleAlert } from 'lucide-react';
import type { ReactElement } from 'react';

import type { EvidenceNode, Thought } from '@/api/types/thought';
import { KINDS, nodeName, SIDES } from '@/components/team/look';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  thought: Thought;
  picked: string | null;
  onPick: (id: string) => void;
}

const ORDER = { for: 0, against: 1, neutral: 2 };

/** The same content as the map, for phones, screen readers and quick reading. */
export function EvidenceList({ thought, picked, onPick }: Props): ReactElement {
  const troubled = new Set(thought.problems.map(({ about }) => about));
  const rows = [...thought.nodes].sort((a, b) => ORDER[a.side] - ORDER[b.side]);
  return (
    <Table>
      <TableCaption className="sr-only">{t('Evidence of this decision')}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t('Evidence')}</TableHead>
          <TableHead>{t('Direction')}</TableHead>
          <TableHead className="text-right">{t('Measured influence')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((node: EvidenceNode) => {
          const { Icon, name: kind } = KINDS[node.kind];
          const side = SIDES[node.side];
          return (
            <TableRow
              key={node.id}
              data-state={picked === node.id ? 'selected' : undefined}
            >
              <TableCell className="max-w-72 whitespace-normal">
                <button
                  type="button"
                  onClick={() => onPick(node.id)}
                  className="flex items-start gap-2 rounded text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon aria-label={kind} className="mt-0.5 size-4 shrink-0" />
                  {nodeName(node)}
                  {troubled.has(node.id) && (
                    <TriangleAlert
                      aria-label={t('Something is wrong with it')}
                      className="mt-0.5 size-3.5 shrink-0 text-warn"
                    />
                  )}
                </button>
              </TableCell>
              <TableCell className={cn('font-medium', side.text)}>
                {side.sign} {side.name}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {node.weight === null ? '–' : formatPercent(node.weight * 100)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
