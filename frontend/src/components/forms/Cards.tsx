import type { LucideIcon } from 'lucide-react';
import { type ReactElement, useId } from 'react';

import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

export interface CardChoice {
  value: string;
  title: string;
  text: string;
  Icon: LucideIcon;
  /** A short word of advice, such as a recommendation. */
  badge?: string;
}

interface Props {
  label: string;
  items: CardChoice[];
  value: string;
  onPick: (value: string) => void;
}

/** Large radio buttons with an explanation. */
export function Cards({ label, items, value, onPick }: Props): ReactElement {
  const id = useId();
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={onPick}
      className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))] in-data-rows:gap-2 in-data-rows:[grid-template-columns:repeat(auto-fit,minmax(min(100%,9.5rem),1fr))]"
    >
      {items.map(({ value: key, title, text, Icon, badge }) => (
        <label
          key={key}
          htmlFor={`${id}-${key}`}
          className={cn(
            'grid cursor-pointer content-start gap-2 rounded-xl border bg-card p-4 transition-colors in-data-rows:p-3',
            'hover:border-input has-focus-visible:ring-2 has-focus-visible:ring-ring',
            key === value && 'border-primary bg-primary/8 ring-1 ring-primary',
          )}
        >
          <span className="flex items-start justify-between">
            <Icon
              aria-hidden
              className={cn(
                'size-6 text-muted-foreground',
                key === value && 'text-primary',
              )}
            />
            <RadioGroupItem
              id={`${id}-${key}`}
              value={key}
              aria-describedby={`${id}-${key}-text`}
            />
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <b className="font-medium">{title}</b>
            {badge && <Badge>{badge}</Badge>}
          </span>
          <small
            id={`${id}-${key}-text`}
            className="text-sm text-muted-foreground in-data-rows:text-xs"
          >
            {text}
          </small>
        </label>
      ))}
    </RadioGroup>
  );
}
