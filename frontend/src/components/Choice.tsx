import type { ReactElement } from 'react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

interface Props<K extends string> {
  label: string;
  options: readonly (readonly [key: K, text: string])[];
  value: K;
  onPick: (key: K) => void;
}

/** A row of choices where exactly one is active. */
export const Choice = <K extends string>(props: Props<K>): ReactElement => (
  <ToggleGroup
    type="single"
    variant="outline"
    size="sm"
    aria-label={props.label}
    value={props.value}
    // Pressing the active choice again would otherwise leave none.
    onValueChange={(key) => key && props.onPick(key as K)}
  >
    {props.options.map(([key, text]) => (
      <ToggleGroupItem
        key={key}
        value={key}
        className="px-3 data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-foreground"
      >
        {text}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
