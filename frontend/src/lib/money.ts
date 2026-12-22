// Amounts of money, always with their currency, thousands apart and signs where they matter.
import { lang } from './i18n';

const locale = lang === 'id' ? 'id-ID' : 'en-GB';
const DASH = '–';
/** Nobody counts the hundredths of these. */
const WHOLE = new Set(['IDR', 'JPY', 'KRW', 'VND', 'HUF', 'CLP']);

// The account decides it, and there is only one account. Set once the account is known.
let ofAccount = '';
export const setAccountCurrency = (currency: string): void => {
  ofAccount = currency;
};

const formats = new Map<string, Intl.NumberFormat>();

function formatOf(currency: string, isGain: boolean): Intl.NumberFormat {
  const key = `${currency}|${isGain}`;
  let format = formats.get(key);
  if (!format) {
    const digits = WHOLE.has(currency) ? 0 : 2;
    format = new Intl.NumberFormat(locale, {
      ...(currency && {
        style: 'currency',
        currency,
        // "$" is the US dollar here; other dollars keep their country, as in "AU$".
        currencyDisplay: currency === 'USD' ? 'narrowSymbol' : 'symbol',
      }),
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      signDisplay: isGain ? 'exceptZero' : 'auto',
    });
    formats.set(key, format);
  }
  return format;
}

function write(value: number | null | undefined, currency: string, isGain: boolean) {
  if (value === null || value === undefined || Number.isNaN(value)) return DASH;
  // Cent accounts and the like use codes that no standard knows.
  const isKnown = /^[A-Z]{3}$/.test(currency);
  const text = formatOf(isKnown ? currency : '', isGain).format(value);
  return isKnown || !currency ? text : `${text} ${currency}`;
}

export const formatMoney = (
  value: number | null | undefined,
  currency = ofAccount,
): string => write(value, currency || ofAccount, false);

/** A result, with a plus or a minus in front. */
export const formatGain = (
  value: number | null | undefined,
  currency = ofAccount,
): string => write(value, currency || ofAccount, true);
