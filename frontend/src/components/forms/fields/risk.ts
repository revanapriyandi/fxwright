import { t } from '@/lib/i18n';

import type { Field } from '../types';

export const LOSS_LIMITS: Field[] = [
  {
    path: 'risk.risk_per_trade_pct',
    label: t('Risk per trade'),
    help: t('How much of your equity one losing trade may cost.'),
    kind: 'number',
    unit: '%',
    min: 0.01,
    max: 5,
    step: 0.1,
  },
  {
    path: 'risk.max_risk_per_trade_pct',
    label: t('Most risk when the minimum lot forces it'),
    help: t(
      'Small accounts cannot always hit the target. Above this number the AI skips the trade.',
    ),
    kind: 'number',
    unit: '%',
    min: 0.01,
    max: 5,
    step: 0.1,
  },
  {
    path: 'risk.max_daily_loss_pct',
    label: t('Daily loss limit'),
    help: t('Reaching it closes positions and ends trading for the day.'),
    kind: 'number',
    unit: '%',
    min: 0.1,
    max: 10,
    step: 0.5,
  },
  {
    path: 'risk.max_drawdown_pct',
    label: t('Limit below the highest equity'),
    help: t('Reaching it stops the AI until you allow it to continue.'),
    kind: 'number',
    unit: '%',
    min: 1,
    max: 50,
    step: 1,
  },
  {
    path: 'risk.min_equity',
    money: true,
    label: t('Stop below this equity'),
    help: t('In the currency of your account. 0 turns this extra floor off.'),
    kind: 'number',
    min: 0,
    step: 1,
  },
];

export const TRADE_LIMITS: Field[] = [
  {
    path: 'risk.max_open_positions',
    label: t('Open positions at once'),
    kind: 'number',
    min: 1,
    max: 20,
    step: 1,
  },
  {
    path: 'risk.max_trades_per_day',
    label: t('Trades per day'),
    kind: 'number',
    min: 1,
    max: 100,
    step: 1,
  },
  {
    path: 'risk.max_losses_per_day',
    label: t('Losing trades per day'),
    kind: 'number',
    min: 1,
    max: 50,
    step: 1,
  },
  {
    path: 'risk.max_margin_use_pct',
    label: t('Most margin in use'),
    kind: 'number',
    unit: '%',
    min: 1,
    max: 80,
    step: 1,
  },
  {
    path: 'risk.close_before_weekend',
    label: t('Close positions before the weekend'),
    help: t('Prices can jump while the market is closed, right past a stop loss.'),
    kind: 'switch',
  },
  {
    path: 'risk.day_timezone',
    label: t('Your time zone'),
    help: t('Decides when a new trading day starts.'),
    kind: 'zone',
  },
];
