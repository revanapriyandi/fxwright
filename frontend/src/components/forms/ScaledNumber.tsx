import type { ReactElement } from 'react';

import { MoneyInput } from './MoneyInput';
import { NumberInput } from './NumberInput';
import type { ControlProps, Field } from './types';
import type { Draft } from './useDraft';

const PRECISION = 12; // hides the noise of binary fractions when scaling
const tidy = (value: number): number => Number(value.toPrecision(PRECISION));

interface Props {
  draft: Draft;
  field: Field;
  control: ControlProps;
}

export function ScaledNumber({ draft, field, control }: Props): ReactElement {
  const { path, scale = 1, min, max, step, money } = field;
  const Input = money ? MoneyInput : NumberInput;
  const stored = draft.get(path);
  const write = (value: number): void => {
    // An empty box goes out as text, so the server names the field instead of guessing.
    draft.set(path, Number.isNaN(value) ? '' : tidy(value / scale));
  };
  return (
    <Input
      value={stored === '' ? NaN : tidy(Number(stored) * scale)}
      onNumber={write}
      {...{ min, max, step }}
      {...control}
    />
  );
}
