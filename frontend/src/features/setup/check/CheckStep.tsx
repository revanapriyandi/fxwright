import { Brain, CandlestickChart, Newspaper, RotateCw, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { type ReactElement, useEffect } from 'react';

import type { Check } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { CheckList } from '@/components/CheckList';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { formatTime } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

import { Block } from '../Block';
import type { Setup } from '../types';
import { StartPanel } from './StartPanel';
import { useVerify } from './useVerify';

const AREAS: { about: Check['about']; Icon: LucideIcon; title: string }[] = [
  { about: 'account', Icon: Wallet, title: t('Account') },
  { about: 'ai', Icon: Brain, title: t('The AI') },
  { about: 'markets', Icon: CandlestickChart, title: t('Markets') },
  { about: 'world', Icon: Newspaper, title: t('News and events') },
];

/** Everything is tried once for real before money is at stake. */
export function CheckStep({ setup }: { setup: Setup }): ReactElement {
  const { data, isPending, error, mutate, submittedAt } = useVerify(setup);
  useEffect(() => mutate(), [mutate]);
  const wrong = data?.filter(({ ok }) => ok === false).length ?? 0;
  const isSound = Boolean(data) && !isPending && wrong === 0;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1" aria-live="polite">
            {isPending ? (
              <Loading text={t('Trying the account, the AI and the markets')} />
            ) : error ? (
              <Note tone="bad">{tx(error.message)}</Note>
            ) : (
              data && (
                <Note tone={wrong ? 'bad' : 'good'}>
                  {wrong
                    ? t('{n} problems to solve before it can start', { n: wrong })
                    : t('Everything works. Checked at {time}.', {
                        time: formatTime(submittedAt / 1000),
                      })}
                </Note>
              )
            )}
          </div>
          <ActionButton variant="outline" busy={isPending} onClick={() => mutate()}>
            <RotateCw /> {t('Check again')}
          </ActionButton>
        </div>
        {data && (
          <div className="grid gap-4 md:grid-cols-2">
            {AREAS.map(({ about, Icon, title }) => {
              const checks = data.filter((one) => one.about === about);
              return (
                checks.length > 0 && (
                  <Block key={about} Icon={Icon} title={title}>
                    <CheckList checks={checks} />
                  </Block>
                )
              );
            })}
          </div>
        )}
      </div>
      <StartPanel setup={setup} isSound={isSound} />
    </div>
  );
}
