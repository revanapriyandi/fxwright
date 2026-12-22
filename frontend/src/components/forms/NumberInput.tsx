import { type ComponentProps, type ReactElement, useState } from 'react';

import { TextInput } from './TextInput';

interface Props extends Omit<ComponentProps<typeof TextInput>, 'value' | 'onChange'> {
  value: number | null;
  /** NaN while the box is empty or incomplete. */
  onNumber: (value: number) => void;
}

const write = (value: number | null): string =>
  value === null || Number.isNaN(value) ? '' : String(value);

/** Keeps what was typed, such as "0." on the way to "0.5", and reports the number. */
export function NumberInput({ value, onNumber, ...rest }: Props): ReactElement {
  const [text, setText] = useState(write(value));
  const typed = text === '' ? NaN : Number(text);
  // A value set from outside, for example by a preset, replaces what was typed.
  const shown = value === null || Object.is(typed, value) ? text : write(value);
  return (
    <TextInput
      type="number"
      inputMode="decimal"
      step="any"
      value={shown}
      onChange={(event) => {
        setText(event.target.value);
        onNumber(event.target.value === '' ? NaN : event.target.valueAsNumber);
      }}
      {...rest}
    />
  );
}
