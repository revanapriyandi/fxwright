import {
  CalendarClock,
  CandlestickChart,
  GraduationCap,
  Hand,
  type LucideIcon,
  MessageSquareText,
  ShieldAlert,
  Target,
} from 'lucide-react';
import type { ReactElement } from 'react';

import { PERMISSIONS } from '@/components/agent/permissions';
import { type Chip, Chips } from '@/components/forms/Chips';
import { Textarea } from '@/components/ui/textarea';
import { formatMoney } from '@/lib/format';
import { t } from '@/lib/i18n';

import type { About } from '../about';
import { Block } from '../Block';
import type { Setup } from '../types';
import { EXPERIENCES, GOALS, INTERESTS, LOSSES, STYLES } from './questions';

const WIDE = 'lg:col-span-2';

interface QuestionProps {
  Icon: LucideIcon;
  title: string;
  items: Chip[];
  chosen: string;
  className?: string;
  onChoose: (value: string) => void;
}

/** One question with one answer. */
const Question = (props: QuestionProps): ReactElement => (
  <Block Icon={props.Icon} title={props.title} className={props.className}>
    <Chips
      label={props.title}
      items={props.items}
      chosen={[props.chosen]}
      onChange={([value]) => props.onChoose(value)}
    />
  </Block>
);

const Aside = ({ text }: { text: string }): ReactElement => (
  <small className="text-xs text-muted-foreground">{text}</small>
);

/** Several answers, or none. */
const Interests = ({ about, setAbout }: Setup): ReactElement => (
  <Block
    Icon={CandlestickChart}
    title={t('Which markets interest you?')}
    aside={<Aside text={t('None means the AI chooses')} />}
    className={WIDE}
  >
    <Chips
      multiple
      label={t('Which markets interest you?')}
      items={INTERESTS}
      chosen={about.interests}
      onChange={(interests) => setAbout({ interests })}
    />
  </Block>
);

const Remarks = ({ about, setAbout }: Setup): ReactElement => (
  <Block
    Icon={MessageSquareText}
    title={t('Anything else it should respect?')}
    aside={<Aside text={t('optional')} />}
    className={WIDE}
  >
    <Textarea
      rows={3}
      maxLength={1000}
      aria-label={t('Anything else it should respect?')}
      placeholder={t('For example: no trades on Fridays, and avoid US inflation days.')}
      value={about.note}
      onChange={(event) => setAbout({ note: event.target.value })}
    />
  </Block>
);

/** The questions whose answers decide the direction of the plan. */
export function AboutStep({ setup }: { setup: Setup }): ReactElement {
  const { about, setAbout, equity, currency } = setup;
  const choose = <K extends keyof About>(key: K) => ({
    chosen: String(about[key]),
    onChoose: (value: string) => setAbout({ [key]: value } as Partial<About>),
  });
  const losses = LOSSES.map((pct) => ({
    value: String(pct),
    title: `${pct}%`,
    text: formatMoney((equity * pct) / 100, currency),
  }));
  const permissions = PERMISSIONS.map(({ id, name, text }) => ({
    value: id,
    title: name,
    text,
  }));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Question
        Icon={Target}
        title={t('What is your goal?')}
        items={GOALS}
        {...choose('goal')}
      />
      <Question
        Icon={GraduationCap}
        title={t('How much do you know about trading?')}
        items={EXPERIENCES}
        {...choose('experience')}
      />
      <Question
        Icon={ShieldAlert}
        title={t('How much can you bear to lose in total?')}
        items={losses}
        chosen={String(about.loss_pct)}
        onChoose={(value) => setAbout({ loss_pct: Number(value) })}
      />
      <Question
        Icon={CalendarClock}
        title={t('How often should it trade?')}
        items={STYLES}
        {...choose('style')}
      />
      <Question
        Icon={Hand}
        title={t('How far may the AI go?')}
        items={permissions}
        className={WIDE}
        {...choose('permission')}
      />
      <Interests {...setup} />
      <Remarks {...setup} />
    </div>
  );
}
