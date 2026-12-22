import { t } from '@/lib/i18n';

import type { Question } from './context';

const WORD = t('REAL MONEY');

/** Before the account of the program becomes a real one. */
export const REAL_ACCOUNT: Question = {
  title: t('Switch to real money?'),
  text: t(
    'From the next start the AI trades with your own money, and you can lose all of it. Your limits under Risk hold for every trade.',
  ),
  yes: t('Use real money'),
  danger: true,
  word: WORD,
};

/** Before the AI may open and close real trades without a click. */
export const ALONE_WITH_REAL_MONEY: Question = {
  title: t('Let the AI act alone with real money?'),
  text: t(
    'It opens and closes real trades around the clock without asking you. The size, the stop loss and every limit under Risk are enforced by the program, and it asks again when its trades lose clearly. Nobody can promise that it earns money.',
  ),
  yes: t('Let it act'),
  danger: true,
  word: WORD,
};
