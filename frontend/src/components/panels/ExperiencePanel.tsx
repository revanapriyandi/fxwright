import { GraduationCap, Volume2, VolumeX } from 'lucide-react';
import type { ReactElement } from 'react';

import { useExperience } from '@/api/ai';
import type { Experience } from '@/api/types';
import { Scroll } from '@/components/desk/Scroll';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { formatMoment, formatR } from '@/lib/format';
import { t } from '@/lib/i18n';
import { strategyLabel } from '@/lib/names';

import { Growth } from './Growth';

const NAMES: Partial<Record<string, string>> = {
  llm: t('Second opinion'),
  jev: 'Jev',
  news: t('News filter'),
  turmoil: t('Panic filter'),
};

/** How the trades went that a voice warned about, against those it let pass. */
function Voice({
  voice,
  enough,
}: {
  voice: Experience['voices'][number];
  enough: number;
}): ReactElement {
  const { voice: id, doubted, doubted_r, passed, passed_r, muted } = voice;
  const Icon = muted ? VolumeX : Volume2;
  return (
    <li className="grid gap-1.5 rounded-lg border p-3 text-xs">
      <b className="flex items-center gap-2 text-sm">
        <Icon aria-hidden className={muted ? 'size-4 text-down' : 'size-4 text-up'} />
        {NAMES[id] ?? id}
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          {muted
            ? t('No longer counts')
            : doubted < enough
              ? t('{n} of {all} to judge it', { n: doubted, all: enough })
              : t('Counts')}
        </span>
      </b>
      <p className="flex justify-between text-muted-foreground">
        {t('Doubted, {n} trades', { n: doubted })} <span>{formatR(doubted_r)}</span>
      </p>
      <p className="flex justify-between text-muted-foreground">
        {t('Let pass, {n} trades', { n: passed })} <span>{formatR(passed_r)}</span>
      </p>
    </li>
  );
}

const Lesson = ({ one }: { one: Experience['lessons'][number] }): ReactElement => (
  <li className="grid gap-1 border-l-2 border-primary/40 pl-3 text-sm">
    <span className="text-xs text-muted-foreground">
      {one.symbol}, {strategyLabel(one.strategy).name}, {formatR(one.r)},{' '}
      {formatMoment(one.closed)}
      {one.is_chance && `, ${t('probably chance')}`}
    </span>
    {one.lesson}
  </li>
);

/** What the bot learned from its own trades, and whether its AI voices deserve to be heard. */
export function ExperiencePanel(): ReactElement {
  const experience = useExperience();
  return (
    <Loaded query={experience}>
      {({ voices, lessons, enough, growth }) =>
        voices.length || lessons.length || growth.length > 1 ? (
          <Scroll className="grid content-start gap-4">
            <Growth rounds={growth} />
            <h3 className="flex items-center gap-1 text-sm font-semibold">
              {t('Record of the advisors')}
              <HelpTip
                about={t('Record of the advisors')}
                text={t(
                  'Every opinion is written down before the outcome is known, also about trades that were cancelled. An AI whose doubts would have cost money loses its say.',
                )}
              />
            </h3>
            <ul className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))]">
              {voices.map((voice) => (
                <Voice key={voice.voice} voice={voice} enough={enough} />
              ))}
            </ul>
            <h3 className="text-sm font-semibold">{t('Lessons from its trades')}</h3>
            <ul className="grid gap-3">
              {lessons.map((one) => (
                <Lesson key={one.closed} one={one} />
              ))}
            </ul>
          </Scroll>
        ) : (
          <Nothing Icon={GraduationCap} title={t('No experience yet')}>
            {t('It grows with every trade the AI considers and closes.')}
          </Nothing>
        )
      }
    </Loaded>
  );
}
