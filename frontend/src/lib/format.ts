// Numbers, prices and dates in the reader's own notation.
import { lang, t } from './i18n';

export { formatGain, formatMoney } from './money';

const locale = lang === 'id' ? 'id-ID' : 'en-GB';
const DASH = '–';
const MINUTE = 60;
const HOUR = 3600;
const DAY = 86_400;

export type Num = number | null | undefined;
const known = (value: Num): value is number =>
  value !== null && value !== undefined && !Number.isNaN(value);

const formats = new Map<string, Intl.NumberFormat>();

function numberFormat(min: number, max: number, signed: boolean): Intl.NumberFormat {
  const key = `${min}|${max}|${signed}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      signDisplay: signed ? 'exceptZero' : 'auto',
    });
    formats.set(key, format);
  }
  return format;
}

interface Style {
  min?: number;
  max: number;
  unit?: string;
  signed?: boolean;
}

function write(value: Num, { min = 0, max, unit = '', signed = false }: Style): string {
  return known(value) ? numberFormat(min, max, signed).format(value) + unit : DASH;
}

export const formatNumber = (value: Num, digits = 2): string =>
  write(value, { max: digits });
/** Always the same number of digits, for columns and axes. */
export const formatFixed = (value: Num, digits: number): string =>
  write(value, { min: digits, max: digits });
export const formatPercent = (value: Num, digits = 1): string =>
  write(value, { max: digits, unit: '%' });
export const formatChange = (value: Num): string =>
  write(value, { min: 1, max: 1, unit: '%', signed: true });
export const formatR = (value: Num): string =>
  write(value, { min: 2, max: 2, unit: 'R', signed: true });
export const formatPrice = (value: Num): string =>
  write(value, { min: 2, max: known(value) && value > 20 ? 3 : 5 });

type DateFormat = (seconds: Num) => string;

function dateFormat(options: Intl.DateTimeFormatOptions): DateFormat {
  const format = new Intl.DateTimeFormat(locale, options);
  return (seconds) => (seconds ? format.format(new Date(seconds * 1000)) : DASH);
}

export const formatTime = dateFormat({ hour: '2-digit', minute: '2-digit' });
export const formatDay = dateFormat({ day: 'numeric', month: 'short' });
export const formatDate = dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });
export const formatMonth = dateFormat({ month: 'short', year: '2-digit' });
export const formatMonthName = dateFormat({ month: 'short' });
export const formatWeekday = dateFormat({
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
export const formatMoment = dateFormat({
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const MONDAY = Date.UTC(2024, 0, 1) / 1000;
const shortWeekday = new Intl.DateTimeFormat(locale, {
  weekday: 'short',
  timeZone: 'UTC',
});

/** Short name of a weekday, where 0 is Monday. */
export const formatWeekdayShort = (day: number): string =>
  shortWeekday.format(new Date((MONDAY + day * DAY) * 1000));

/** "in 21 min" or "3 hr ago", from a difference in seconds. */
export function formatRelative(seconds: number): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'long' });
  const size = Math.abs(seconds);
  if (size < 45) return t('just now');
  if (size < HOUR) return format.format(Math.round(seconds / MINUTE), 'minute');
  if (size < DAY) return format.format(Math.round(seconds / HOUR), 'hour');
  return format.format(Math.round(seconds / DAY), 'day');
}
