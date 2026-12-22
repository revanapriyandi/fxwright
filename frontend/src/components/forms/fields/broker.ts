import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const PRACTICE_BALANCE: Field = {
  path: 'broker.practice_balance',
  money: true,
  label: t('Practice balance'),
  unit: 'USD',
  kind: 'number',
  min: 10,
  step: 100,
  help: t(
    'Choose what you would really start with. It decides which trades are possible.',
  ),
};

export const MT5_LOGIN: Field[] = [
  {
    path: 'broker.server',
    label: t('Server name'),
    optional: true,
    help: t('As shown when you log in to MetaTrader 5, for example YourBroker-Demo.'),
  },
  {
    path: 'FXWRIGHT_MT5_LOGIN',
    label: t('Account number'),
    kind: 'secret',
    visible: true,
    optional: true,
  },
  {
    path: 'FXWRIGHT_MT5_PASSWORD',
    label: t('Trading password'),
    kind: 'secret',
    optional: true,
    help: t('Stays on this computer, in the file .env.'),
  },
];

export const TERMINAL_PATH: Field = {
  path: 'broker.terminal_path',
  label: t('Program of MetaTrader 5'),
  kind: 'path',
  optional: true,
  help: t(
    'The file terminal64.exe. Only needed when it is installed in an unusual place.',
  ),
};
