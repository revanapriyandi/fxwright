import { MessageCircleQuestion, RotateCw } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import type { TradingPlan } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { Chips } from '@/components/forms/Chips';
import { t } from '@/lib/i18n';

import { Block } from '../Block';
import type { Setup } from '../types';

interface Props {
  setup: Setup;
  questions: TradingPlan['questions'];
}

/** What the AI still wants to know. The plan stands without it, and gets better with it. */
export function FollowUp({ setup, questions }: Props): ReactElement {
  const { about, setAbout, planning } = setup;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const update = (): void => {
    const told = { ...about, answers };
    setAbout({ answers });
    planning.make(true, told);
  };
  return (
    <Block Icon={MessageCircleQuestion} title={t('The AI would like to know')}>
      {questions.map(({ question, options }) => (
        <div key={question} className="grid gap-2">
          <p className="text-sm">{question}</p>
          <Chips
            label={question}
            items={options.map((option) => ({ value: option, title: option }))}
            chosen={question in answers ? [answers[question]] : []}
            onChange={([value]) => setAnswers((old) => ({ ...old, [question]: value }))}
          />
        </div>
      ))}
      <ActionButton
        variant="outline"
        className="justify-self-start"
        disabled={!Object.keys(answers).length}
        onClick={update}
      >
        <RotateCw /> {t('Improve the plan')}
      </ActionButton>
    </Block>
  );
}
