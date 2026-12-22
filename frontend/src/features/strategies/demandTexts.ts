import type { GateName } from '@/api/types';
import { formatNumber, formatPercent, formatR } from '@/lib/format';
import { t } from '@/lib/i18n';

interface Demand {
  name: string;
  why: string;
  show: (value: number | null) => string;
  need: (value: number) => string;
}

const share = (value: number | null): string =>
  formatPercent(value === null ? null : value * 100, 0);

/** The five demands of the evidence gate in plain words. */
export const DEMANDS: Record<GateName, Demand> = {
  trades: {
    name: t('Enough trades'),
    why: t('Few trades prove nothing.'),
    show: (value) => formatNumber(value, 0),
    need: (value) => t('at least {n}', { n: value }),
  },
  profit_factor: {
    name: t('Profit factor'),
    why: t('Money won for every unit lost.'),
    show: formatNumber,
    need: (value) => t('at least {n}', { n: formatNumber(value) }),
  },
  stressed_mean_r: {
    name: t('Survives higher costs'),
    why: t('Average result if costs were half as high again.'),
    show: formatR,
    need: () => t('above zero'),
  },
  confidence: {
    name: t('Not just luck'),
    why: t('Certainty after counting every attempt that was made.'),
    show: share,
    need: (value) => t('at least {n}', { n: share(value) }),
  },
  loss_probability: {
    name: t('Chance of a loss'),
    why: t('How often the choice lost money in other periods.'),
    show: share,
    need: (value) => t('at most {n}', { n: share(value) }),
  },
};
