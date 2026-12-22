import { type ReactElement, type ReactNode, useId } from 'react';

import { cn } from '@/lib/utils';

export interface Chip {
  value: string;
  title: string;
  text?: ReactNode;
}

interface Props {
  label: string;
  items: Chip[];
  chosen: string[];
  /** Several may be chosen. */
  multiple?: boolean;
  onChange: (chosen: string[]) => void;
}

// Full rows only, so that no answer stands alone on a line of its own.
const COLUMNS: Partial<Record<number, string>> = {
  2: 'grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'grid-cols-2',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
};

/** Short answers to tap: native radio buttons or check boxes in a friendlier shape. */
export function Chips({ label, items, chosen, multiple, onChange }: Props): ReactElement {
  const name = useId();
  const toggle = (value: string): void => {
    if (!multiple) onChange([value]);
    else if (chosen.includes(value)) onChange(chosen.filter((one) => one !== value));
    else onChange([...chosen, value]);
  };
  return (
    <div
      role={multiple ? 'group' : 'radiogroup'}
      aria-label={label}
      className={cn('grid gap-2', COLUMNS[items.length] ?? COLUMNS[2])}
    >
      {items.map(({ value, title, text }) => {
        const isOn = chosen.includes(value);
        return (
          <label
            key={value}
            className={cn(
              'grid cursor-pointer content-start gap-0.5 rounded-lg border bg-card px-3 py-2.5 text-sm transition-colors',
              'hover:border-input has-focus-visible:ring-2 has-focus-visible:ring-ring',
              isOn && 'border-primary bg-primary/8 ring-1 ring-primary',
            )}
          >
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              checked={isOn}
              onChange={() => toggle(value)}
              className="sr-only"
            />
            <span className="font-medium">{title}</span>
            {text && <small className="text-xs text-muted-foreground">{text}</small>}
          </label>
        );
      })}
    </div>
  );
}
