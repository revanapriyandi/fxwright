import { type ReactElement, useId } from 'react';

import { Field, FieldContent, FieldDescription } from '@/components/ui/field';
import { Switch as SwitchControl } from '@/components/ui/switch';

import { RowLabel } from './RowLabel';

interface Props {
  /** Name of the setting, which decides its icon. */
  path?: string;
  label: string;
  help?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

export function Switch({ path, label, help, on, onChange }: Props): ReactElement {
  const id = useId();
  return (
    <Field
      orientation="horizontal"
      className="rounded-lg border bg-muted/40 p-3 in-data-rows:rounded-none in-data-rows:border-0 in-data-rows:bg-transparent in-data-rows:px-0"
    >
      <FieldContent>
        <RowLabel {...{ path, label, help }} htmlFor={id} />
        {help && (
          <FieldDescription id={`${id}-help`} className="text-xs in-data-rows:sr-only">
            {help}
          </FieldDescription>
        )}
      </FieldContent>
      <SwitchControl
        id={id}
        checked={on}
        aria-describedby={help ? `${id}-help` : undefined}
        onCheckedChange={onChange}
      />
    </Field>
  );
}
