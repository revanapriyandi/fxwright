import { t } from './i18n';

type Outcome = [tone: 'good' | 'bad' | 'warn' | 'off', text: string];

/** How each decision of the AI is called on screen. */
export const OUTCOMES: Partial<Record<string, Outcome>> = {
  opened: ['good', t('Opened a trade')],
  'no trade': ['off', t('Waited')],
  holding: ['good', t('Kept it open')],
  closed: ['good', t('Closed a trade')],
  proposed: ['warn', t('Waits for your yes')],
  blocked: ['warn', t('Not allowed now')],
  unknown: ['warn', t('Checking an order')],
  rejected: ['bad', t('Refused by the broker')],
  duplicate: ['off', t('Already handled')],
};
