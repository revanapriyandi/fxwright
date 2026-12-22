import { t } from '@/lib/i18n';

export interface Template {
  name: string;
  text: string;
}

/** Starting points. Every line is meant to be changed. */
export const TEMPLATES: Template[] = [
  {
    name: t('Rules'),
    text: t(
      '# When to stay out\n\n- No trade in the last hour before a rate decision\n- No trade when the news and the chart disagree\n- After two losses in a row, wait until the next day\n\n# How to explain\n\n- Name the figure that decided',
    ),
  },
  {
    name: t('Strategy'),
    text: t(
      '# My strategy\n\n- Only trade with the trend on H4\n- Enter after a pullback, not after a long run\n- Stop behind the last high or low\n- Target at least twice as far as the stop\n\n# When it does not hold\n\n- Flat markets with an ADX below 20',
    ),
  },
  {
    name: t('Markets'),
    text: t(
      '# What I know about my markets\n\n- EURUSD is quiet at night, wait for London\n- Gold reacts strongly to US inflation figures\n\n# What I do not want\n\n- Two positions that bet against the dollar at once',
    ),
  },
];
