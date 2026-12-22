import type { ReactElement } from 'react';

import {
  Select as SelectRoot,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import type { ControlProps } from './types';

const EMPTY = '__all__'; // the library reserves the empty text for "nothing chosen"

interface Props extends Partial<ControlProps> {
  options: [value: string, text: string][];
  value: string;
  /** For a list without a visible label. */
  'aria-label'?: string;
  onPick: (value: string) => void;
  /** Small, for a bar of controls. */
  size?: 'sm' | 'default';
}

export const Select = ({
  options,
  value,
  onPick,
  size,
  ...control
}: Props): ReactElement => (
  <SelectRoot
    value={value || EMPTY}
    onValueChange={(next) => onPick(next === EMPTY ? '' : next)}
  >
    <SelectTrigger
      size={size}
      className="w-full"
      id={control.id}
      aria-label={control['aria-label']}
      aria-describedby={control['aria-describedby']}
      aria-invalid={control['aria-invalid']}
    >
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {options.map(([key, text]) => (
        <SelectItem key={key || EMPTY} value={key || EMPTY}>
          {text}
        </SelectItem>
      ))}
    </SelectContent>
  </SelectRoot>
);
