import { motion } from 'motion/react';
import { type KeyboardEvent, type ReactElement, useMemo } from 'react';

import type { EvidenceNode, Thought } from '@/api/types/thought';
import { actionName, KINDS, nodeName, ROLES, SIDES } from '@/components/team/look';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { arrange, type Bubble, CENTER, CORE, HEIGHT, WIDTH } from './layout';

interface Props {
  thought: Thought;
  picked: string | null;
  onPick: (id: string | null) => void;
}

const LETTER = 5.4; // about the width of one, at the size used below
const cut = (text: string, most: number): string =>
  text.length > most ? `${text.slice(0, most - 1)}…` : text;

/** At most two lines that fit into a bubble. */
function linesOf(text: string, r: number): string[] {
  const most = Math.max(Math.floor((r * 1.75) / LETTER), 6);
  if (text.length <= most) return [text];
  const space = text.lastIndexOf(' ', most);
  if (space < 1) return [cut(text, most)];
  return [text.slice(0, space), cut(text.slice(space + 1), most - 1)];
}

const DASH: Record<EvidenceNode['side'], string | undefined> = {
  for: undefined,
  against: '6 5',
  neutral: '2 5',
};

function onKey(event: KeyboardEvent, act: () => void): void {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  act();
}

function Dot({
  bubble,
  index,
  isPicked,
  isFaded,
  hasProblem,
  onPick,
}: {
  bubble: Bubble;
  index: number;
  isPicked: boolean;
  isFaded: boolean;
  hasProblem: boolean;
  onPick: () => void;
}): ReactElement {
  const { node, x, y, r } = bubble;
  const { name: kind } = KINDS[node.kind];
  const { Icon } = node.role ? ROLES[node.role] : KINDS[node.kind];
  const side = SIDES[node.side];
  const name = nodeName(node);
  return (
    <motion.g
      role="button"
      tabIndex={0}
      aria-pressed={isPicked}
      aria-label={`${kind}: ${name}, ${side.name}`}
      className={cn(
        'cursor-pointer outline-none [&:focus-visible>circle]:stroke-[4]',
        side.text,
      )}
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: isFaded ? 0.35 : 1, scale: 1 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.02, 0.4) }}
      style={{ transformOrigin: `${x}px ${y}px` }}
      onClick={onPick}
      onKeyDown={(event) => onKey(event, onPick)}
    >
      <circle
        cx={x}
        cy={y}
        r={r}
        className={cn(side.fill, side.stroke, isPicked ? 'stroke-[3.5]' : 'stroke-[1.5]')}
        strokeDasharray={node.missing ? '3 4' : undefined}
      />
      <Icon aria-hidden x={x - 9} y={y - 24} width={18} height={18} />
      {linesOf(name, r).map((line, i) => (
        <text
          key={line}
          x={x}
          y={y + 8 + i * 12}
          textAnchor="middle"
          className="fill-foreground text-[10px] font-medium"
        >
          {line}
        </text>
      ))}
      <text
        x={x + r * 0.78}
        y={y - r * 0.78}
        textAnchor="middle"
        className="fill-current text-sm font-bold"
      >
        {hasProblem ? '!' : node.side !== 'neutral' && side.sign}
      </text>
    </motion.g>
  );
}

/** What a decision was made of: a click opens one piece of the evidence. */
export function BubbleMap({ thought, picked, onPick }: Props): ReactElement {
  const { nodes, links, decision, problems } = thought;
  const bubbles = useMemo(() => arrange(nodes), [nodes]);
  const at = new Map(bubbles.map((bubble) => [bubble.node.id, bubble]));
  const troubled = new Set(problems.map(({ about }) => about));
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="group"
      aria-label={t('Map of the decision')}
      className="h-full max-h-[60vh] min-h-72 w-full select-none"
    >
      {links.map(({ from, to }) => {
        const start = at.get(from);
        if (!start) return null;
        const end = at.get(to) ?? CENTER;
        const isPicked = picked === from;
        return (
          <line
            key={from}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            strokeDasharray={DASH[start.node.side]}
            className={cn(
              SIDES[start.node.side].stroke,
              isPicked ? 'stroke-2 opacity-100' : 'stroke-1 opacity-35',
            )}
          />
        );
      })}
      <g>
        <circle
          cx={CENTER.x}
          cy={CENTER.y}
          r={CORE}
          className="fill-background stroke-foreground stroke-2"
        />
        <text
          x={CENTER.x}
          y={CENTER.y + 1}
          textAnchor="middle"
          className="fill-foreground text-xl font-semibold"
        >
          {actionName(decision.action)}
        </text>
        <text
          x={CENTER.x}
          y={CENTER.y + 20}
          textAnchor="middle"
          className="fill-muted-foreground text-xs"
        >
          {thought.symbol}
        </text>
      </g>
      {bubbles.map((bubble, i) => (
        <Dot
          key={bubble.node.id}
          bubble={bubble}
          index={i}
          isPicked={picked === bubble.node.id}
          isFaded={picked !== null && picked !== bubble.node.id}
          hasProblem={troubled.has(bubble.node.id)}
          onPick={() => onPick(picked === bubble.node.id ? null : bubble.node.id)}
        />
      ))}
    </svg>
  );
}
