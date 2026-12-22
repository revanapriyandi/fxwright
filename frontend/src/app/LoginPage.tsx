import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactElement, useState } from 'react';

import { post } from '@/api/client';
import { ActionButton } from '@/components/ActionButton';
import { Backdrop } from '@/components/Backdrop';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { TextInput } from '@/components/forms/TextInput';
import { Logo } from '@/components/Logo';
import { Card, CardContent } from '@/components/ui/card';
import { t } from '@/lib/i18n';

export function LoginPage(): ReactElement {
  const [password, setPassword] = useState('');
  const queries = useQueryClient();
  const login = useMutation({
    mutationFn: () => post('login', { password }),
    onSuccess: () => queries.resetQueries(),
  });
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    login.mutate();
  };
  return (
    <main className="relative isolate grid min-h-dvh place-items-center p-4">
      <Backdrop className="-z-10" />
      <Card className="w-full max-w-sm">
        <CardContent>
          <form className="grid gap-5" onSubmit={submit}>
            <h1 className="flex items-center gap-3 text-xl font-semibold">
              <Logo /> FXWright
            </h1>
            <FieldLayout label={t('Password')} error={login.error?.message}>
              {(control) => (
                <TextInput
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  {...control}
                />
              )}
            </FieldLayout>
            <ActionButton type="submit" size="lg" busy={login.isPending}>
              {t('Log in')}
            </ActionButton>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
