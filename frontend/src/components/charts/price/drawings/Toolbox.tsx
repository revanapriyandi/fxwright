import {
  ArrowUpRight,
  Eraser,
  type LucideIcon,
  Minus,
  MousePointer2,
  RectangleHorizontal,
  SeparatorVertical,
  Slash,
  Square,
  TableRowsSplit,
  Type,
} from 'lucide-react';
import type { ReactElement } from 'react';

import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import type { Shape } from './types';

const TOOLS: [shape: Shape | null, name: string, Icon: LucideIcon][] = [
  [null, t('Pointer'), MousePointer2],
  ['horizontal', t('Horizontal line'), Minus],
  ['vertical', t('Vertical line'), SeparatorVertical],
  ['trend', t('Trend line'), Slash],
  ['ray', t('Ray'), ArrowUpRight],
  ['channel', t('Channel'), RectangleHorizontal],
  ['fibonacci', t('Fibonacci retracement'), TableRowsSplit],
  ['rectangle', t('Rectangle'), Square],
  ['text', t('Text'), Type],
];

const LOOK =
  'grid size-7 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-3.5 pointer-coarse:size-9';

interface Props {
  active: Shape | null;
  hasDrawings: boolean;
  onPick: (shape: Shape | null) => void;
  onClear: () => void;
}

/** The drawing tools beside the chart. */
export const Toolbox = ({
  active,
  hasDrawings,
  onPick,
  onClear,
}: Props): ReactElement => (
  <div
    role="toolbar"
    aria-orientation="vertical"
    aria-label={t('Drawing tools')}
    className="flex shrink-0 flex-col gap-0.5 overflow-y-auto border-r p-0.5 [scrollbar-width:none]"
  >
    {TOOLS.map(([shape, name, Icon]) => (
      <button
        key={name}
        type="button"
        title={name}
        aria-label={name}
        aria-pressed={active === shape}
        onClick={() => onPick(shape)}
        className={cn(LOOK, active === shape && 'bg-primary/15 text-primary')}
      >
        <Icon aria-hidden />
      </button>
    ))}
    {hasDrawings && (
      <button
        type="button"
        title={t('Remove all drawings')}
        aria-label={t('Remove all drawings')}
        onClick={onClear}
        className={LOOK}
      >
        <Eraser aria-hidden />
      </button>
    )}
  </div>
);
