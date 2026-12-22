import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const TELEGRAM: Field[] = [
  {
    path: 'FXWRIGHT_TELEGRAM_TOKEN',
    label: t('Bot token'),
    kind: 'secret',
    optional: true,
  },
  {
    path: 'FXWRIGHT_TELEGRAM_CHAT_ID',
    label: t('Chat ID'),
    kind: 'secret',
    visible: true,
    optional: true,
  },
];
