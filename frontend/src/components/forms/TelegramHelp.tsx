import type { ReactElement } from 'react';

import { t } from '@/lib/i18n';

export const TelegramHelp = (): ReactElement => (
  <ol className="grid list-decimal gap-1.5 pl-5 text-sm text-muted-foreground marker:text-primary">
    <li>{t('In Telegram, write to @BotFather, send /newbot and copy the token.')}</li>
    <li>
      {t('Write any message to your new AI, then get your chat ID from @userinfobot.')}
    </li>
  </ol>
);
