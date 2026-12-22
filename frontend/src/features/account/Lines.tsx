import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router';

import { Scroll } from '@/components/desk/Scroll';
import { Button } from '@/components/ui/button';

export interface Line {
  id: number;
  name: ReactNode;
  about: string;
  value: ReactNode;
  onOpen?: () => void;
}

const LOOK =
  'flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-xs outline-none';
const PRESSABLE = `${LOOK} hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring`;

function Content({ name, about, value }: Line): ReactElement {
  return (
    <>
      <span className="min-w-0">
        <span className="block truncate font-medium">{name}</span>
        <small className="block truncate text-muted-foreground">{about}</small>
      </span>
      <span className="shrink-0 font-medium tabular-nums">{value}</span>
    </>
  );
}

/** A short list inside a card. A line with more to tell opens on a click. */
export const Lines = ({ items }: { items: Line[] }): ReactElement => (
  <Scroll className="-mx-2 h-auto max-h-48 rounded-md p-0">
    <ul>
      {items.map((line) => (
        <li key={line.id}>
          {line.onOpen ? (
            <button type="button" className={PRESSABLE} onClick={line.onOpen}>
              <Content {...line} />
            </button>
          ) : (
            <div className={LOOK}>
              <Content {...line} />
            </div>
          )}
        </li>
      ))}
    </ul>
  </Scroll>
);

interface MoreProps {
  to: string;
  onClose: () => void;
  children: string;
}

/** The way from a card to the page with everything. */
export const More = ({ to, onClose, children }: MoreProps): ReactElement => (
  <Button variant="outline" size="sm" asChild>
    <Link to={to} onClick={onClose}>
      {children}
    </Link>
  </Button>
);
