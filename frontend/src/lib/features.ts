import { t } from './i18n';

/** Inputs of the AI model in plain words. */
const NAMES: Partial<Record<string, string>> = {
  return_1: t('Move over 1 bar'),
  return_4: t('Move over {n} bars', { n: 4 }),
  return_12: t('Move over {n} bars', { n: 12 }),
  return_24: t('Move over {n} bars', { n: 24 }),
  return_96: t('Move over {n} bars', { n: 96 }),
  gap_ma20: t('Distance to the 20 bar average'),
  gap_ma100: t('Distance to the 100 bar average'),
  range_position: t('Place within the recent range'),
  rsi: t('Buying and selling pressure (RSI)'),
  stochastic: t('Place within the last bars (stochastic)'),
  cci: t('Distance to the usual price (CCI)'),
  macd: t('Momentum (MACD)'),
  awesome: t('Momentum (Awesome Oscillator)'),
  band_position: t('Place within the Bollinger Bands'),
  di: t('Buyers against sellers (DI)'),
  adx: t('Strength of the trend (ADX)'),
  band_width: t('Width of the Bollinger Bands'),
  efficiency: t('How straight the price moves'),
  volatility_ratio: t('Restlessness compared with usual'),
  spread: t('Spread'),
  hour_sin: t('Time of day, first half'),
  hour_cos: t('Time of day, second half'),
  weekday: t('Day of the week'),
  vix: t('Fear index VIX'),
  vix_change: t('Change in fear'),
  uncertainty: t('Policy uncertainty'),
  curve: t('US interest rate curve'),
  us2y_change: t('Change in US rates'),
  side: t('Buy or sell'),
};

export const featureName = (id: string): string => NAMES[id] ?? id.replaceAll('_', ' ');
