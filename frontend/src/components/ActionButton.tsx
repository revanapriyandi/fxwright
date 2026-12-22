import type { ComponentProps, ReactElement } from 'react';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface Props extends ComponentProps<typeof Button> {
  busy?: boolean;
}

/** While busy it keeps its place and its focus, but ignores further presses. */
export const ActionButton = ({
  busy = false,
  onClick,
  children,
  type = 'button',
  ...rest
}: Props): ReactElement => (
  <Button
    type={busy ? 'button' : type}
    aria-busy={busy || undefined}
    onClick={busy ? undefined : onClick}
    {...rest}
  >
    {busy && <Spinner aria-hidden />}
    {children}
  </Button>
);
