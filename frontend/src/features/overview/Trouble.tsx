import type { ReactElement } from 'react';
import { Link } from 'react-router';

import { Note } from '@/components/Note';
import { useStatus } from '@/components/status';
import { t, tx } from '@/lib/i18n';

/** Why the bot ended by itself, when it did. */
export function Trouble(): ReactElement | null {
  const { bot } = useStatus();
  if (!bot.error || bot.running || bot.starting) return null;
  return (
    <Note tone="bad">
      <b>{t('The AI stopped because of a problem.')}</b>
      <p>{tx(bot.error)}</p>
      <Link to="/tools">{t('Check the setup')}</Link>
    </Note>
  );
}
