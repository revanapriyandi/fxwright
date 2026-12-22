import { SendHorizontal } from 'lucide-react';
import { type KeyboardEvent, type ReactElement, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/lib/i18n';

const IDEAS = [
  t('What does the market look like right now?'),
  t('Explain the last decisions of the AI'),
  t('Check the AI, and fix what is wrong'),
  t('Read the news and mark what matters today'),
];

interface Props {
  busy: boolean;
  /** Offer a few questions to begin with. */
  isEmpty: boolean;
  onSay: (text: string) => void;
}

export function Composer({ busy, isEmpty, onSay }: Props): ReactElement {
  const [text, setText] = useState('');
  const say = (words: string): void => {
    if (busy || !words.trim()) return;
    onSay(words);
    setText('');
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    say(text);
  };
  return (
    <div className="grid gap-2 border-t p-2">
      {isEmpty && (
        <div className="flex flex-wrap gap-1.5">
          {IDEAS.map((idea) => (
            <Button key={idea} variant="outline" size="xs" onClick={() => say(idea)}>
              {idea}
            </Button>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          rows={2}
          aria-label={t('Your task or question')}
          placeholder={t('Give the agent a task, or ask it something')}
          className="max-h-40 min-h-0 resize-none text-sm"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <Button
          size="icon"
          aria-label={t('Send')}
          disabled={busy}
          onClick={() => say(text)}
        >
          <SendHorizontal />
        </Button>
      </div>
    </div>
  );
}
