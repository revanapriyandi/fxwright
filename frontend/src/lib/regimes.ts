import { t } from './i18n';

interface Regime {
  name: string;
  text: string;
}

/** The state of a market as brain/market_state.py sees it. */
export const REGIMES: Partial<Record<string, Regime>> = {
  trend: { name: t('Trending'), text: t('The price moves mostly in one direction.') },
  range: { name: t('Sideways'), text: t('The price goes back and forth.') },
  chaos: {
    name: t('Wild'),
    text: t('The price moves far more than usual, so most strategies stay out.'),
  },
};
