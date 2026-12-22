import { type ReactElement, useEffect, useState } from 'react';

import { t } from '@/lib/i18n';

const CANDLES = 7;
const PATIENCE_MS = 3500;

/** The whole screen while there is nothing to show yet. Looks like the one in index.html. */
export function LoadingScreen(): ReactElement {
  const [isSlow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="splash" role="status">
      <span aria-hidden className="splash-candles">
        {Array.from({ length: CANDLES }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      FXWright
      <small>
        {isSlow ? t('Still connecting. The AI itself keeps running.') : t('Loading')}
      </small>
    </div>
  );
}
