import { type ComponentProps, type ReactElement, useState } from 'react';

import { formatFixed, formatNumber } from '@/lib/format';

import { NumberInput } from './NumberInput';
import { TextInput } from './TextInput';

type Props = ComponentProps<typeof NumberInput>;

const show = (value: number | null): string => {
  if (value === null || Number.isNaN(value)) return '';
  return Number.isInteger(value) ? formatNumber(value, 0) : formatFixed(value, 2);
};

/** An amount: easy to read while it rests, and a plain number while it is edited. */
export function MoneyInput({ value, onNumber, ...rest }: Props): ReactElement {
  const [isEdited, setEdited] = useState(false);
  if (isEdited) {
    return (
      <NumberInput
        {...rest}
        value={value}
        onNumber={onNumber}
        // The box was just entered, so the keyboard has to end up in its other form.
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        onBlur={() => setEdited(false)}
      />
    );
  }
  return (
    <TextInput
      {...rest}
      inputMode="decimal"
      value={show(value)}
      onFocus={() => setEdited(true)}
      onChange={() => undefined}
    />
  );
}
