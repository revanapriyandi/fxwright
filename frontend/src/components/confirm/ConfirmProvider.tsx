import { type ReactElement, type ReactNode, useCallback, useState } from 'react';

import { ConfirmDialog } from './ConfirmDialog';
import { type Ask, ConfirmContext, type Question } from './context';

interface Pending {
  question: Question;
  answer: (yes: boolean) => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }): ReactElement {
  const [pending, setPending] = useState<Pending | null>(null);

  const ask = useCallback<Ask>(
    (question) => new Promise((answer) => setPending({ question, answer })),
    [],
  );
  const close = (yes: boolean): void => {
    pending?.answer(yes);
    setPending(null);
  };

  return (
    <ConfirmContext value={ask}>
      {children}
      {pending && <ConfirmDialog question={pending.question} onClose={close} />}
    </ConfirmContext>
  );
}
