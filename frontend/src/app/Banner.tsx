import type { ReactElement } from 'react';
import { Link } from 'react-router';

import type { AppState } from '@/api/types';
import { Note } from '@/components/Note';
import { t, tx } from '@/lib/i18n';

/** Problems that matter on every page. */
export function Banner({
  state,
  offline,
}: {
  state: AppState;
  offline: boolean;
}): ReactElement {
  const { problem } = state;
  return (
    <div className="grid gap-2 px-3 not-empty:pt-3">
      {offline && (
        <Note tone="bad">
          {t('The interface lost contact with FXWright. The numbers below may be old.')}
        </Note>
      )}
      {problem && (
        <Note tone="bad">
          <b>{t('config.yaml needs attention.')}</b>
          <pre className="text-xs whitespace-pre-wrap">{tx(problem)}</pre>
          <Link to="/setup">{t('Run setup again')}</Link>
        </Note>
      )}
    </div>
  );
}
