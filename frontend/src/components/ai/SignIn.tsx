import { LogIn } from 'lucide-react';
import type { ReactElement } from 'react';

import { ActionButton } from '@/components/ActionButton';
import { t } from '@/lib/i18n';

import { useSignIn } from './useSignIn';

interface Props {
  provider: string;
  account: number;
  again?: boolean;
}

/** One click to an AI, without creating a key by hand. */
export function SignIn({ provider, account, again }: Props): ReactElement {
  const { mutate, isPending, stage } = useSignIn(provider, account);
  return (
    <ActionButton
      size="sm"
      variant={again ? 'outline' : 'default'}
      busy={isPending}
      onClick={() => mutate()}
    >
      <LogIn /> {isPending ? stage : again ? t('Sign in again') : t('Sign in')}
    </ActionButton>
  );
}
