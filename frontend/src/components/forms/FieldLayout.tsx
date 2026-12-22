import { type ReactElement, type ReactNode, useId } from 'react';

import { Field, FieldDescription, FieldError } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupText } from '@/components/ui/input-group';
import { cn } from '@/lib/utils';

import { RowLabel } from './RowLabel';
import type { ControlProps } from './types';

interface Props {
  /** Name of the setting, which decides its icon. */
  path?: string;
  label: string;
  help?: string;
  error?: string;
  unit?: string;
  optional?: boolean;
  below?: ReactNode;
  /** The control needs the whole width, below its name. */
  wide?: boolean;
  children: (props: ControlProps) => ReactNode;
}

// Inside an element with `data-rows` the control moves to the right of its explanation.
const ROW =
  'sm:in-data-rows:grid sm:in-data-rows:grid-cols-[minmax(0,1fr)_minmax(9rem,15rem)] sm:in-data-rows:items-center sm:in-data-rows:gap-x-6 sm:in-data-rows:gap-y-0.5';
const CONTROL = 'sm:in-data-rows:col-start-2 sm:in-data-rows:row-start-1';

type NotesProps = Pick<Props, 'help' | 'error' | 'below'> & { id: string };

const Notes = ({ id, help, error, below }: NotesProps): ReactElement => (
  <div className="grid gap-1">
    {help && (
      <FieldDescription id={`${id}-help`} className="text-xs in-data-rows:sr-only">
        {help}
      </FieldDescription>
    )}
    {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    {below}
  </div>
);

/** Label, control, help and error, connected for screen readers. */
export function FieldLayout(props: Props): ReactElement {
  const { path, label, help, error, unit, optional, below, wide, children } = props;
  const id = useId();
  const described = [help && `${id}-help`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ');
  const hasNotes = Boolean(help) || Boolean(error) || Boolean(below);
  const control = children({
    id,
    'aria-describedby': described || undefined,
    'aria-invalid': error ? true : undefined,
    grouped: unit !== undefined,
  });
  return (
    <Field className={cn(!wide && ROW)} data-invalid={error ? true : undefined}>
      <RowLabel {...{ path, label, help, optional }} htmlFor={id} />
      <div className={cn(!wide && CONTROL)}>
        {unit === undefined ? (
          control
        ) : (
          <InputGroup>
            {control}
            <InputGroupAddon align="inline-end" aria-hidden="true">
              <InputGroupText>{unit}</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
        )}
      </div>
      {hasNotes && <Notes id={id} help={help} error={error} below={below} />}
    </Field>
  );
}
