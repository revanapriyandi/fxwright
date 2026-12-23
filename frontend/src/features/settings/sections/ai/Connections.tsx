import { Brain, Link2, MessagesSquare, Newspaper } from 'lucide-react';
import type { ReactElement } from 'react';

import { useAiHealth } from '@/api/ai';
import { AiBoard } from '@/components/ai/AiBoard';
import { t } from '@/lib/i18n';

import { Across, Group } from '@/features/settings/Group';
import type { SectionProps } from '@/features/settings/types';

const ORDER = [
  { Icon: Brain, text: t('Decisions') },
  { Icon: MessagesSquare, text: t('Conversation') },
  { Icon: Newspaper, text: t('Summaries') },
];

/** What comes first when the limits get short. */
const Priorities = (): ReactElement => (
  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
    {t('What matters most is served first:')}
    {ORDER.map(({ Icon, text }, i) => (
      <span key={text} className="flex items-center gap-1.5">
        <b className="text-foreground">{i + 1}</b>
        <Icon aria-hidden className="size-3.5" /> {text}
      </span>
    ))}
  </p>
);

/** Every AI the program may use, in the order of trust. */
export function Connections({ draft, settings }: SectionProps): ReactElement {
  const { data: health } = useAiHealth();
  return (
    <Across>
      <Group
        title={t('Connected AIs')}
        Icon={Link2}
        hint={t(
          'Used from the top. When one runs into its limit or does not answer, the next one takes over by itself, even in the middle of a conversation, and the first returns when its limit is over.',
        )}
      >
        <AiBoard draft={draft} settings={settings} health={health} />
        <Priorities />
      </Group>
    </Across>
  );
}
