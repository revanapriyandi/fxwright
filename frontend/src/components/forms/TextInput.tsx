import type { ComponentProps, ReactElement } from 'react';

import { Input } from '@/components/ui/input';
import { InputGroupInput } from '@/components/ui/input-group';

interface Props extends ComponentProps<'input'> {
  /** Shares its border with a unit. */
  grouped?: boolean;
}

export const TextInput = ({ grouped, ...rest }: Props): ReactElement =>
  grouped ? <InputGroupInput {...rest} /> : <Input {...rest} />;
