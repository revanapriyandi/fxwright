import { DoorOpen, LogOut, SendHorizontal } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { toast } from 'sonner';

import { useSay } from '@/api/team';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { t } from '@/lib/i18n';
import { createStore } from '@/lib/store';

const LONGEST = 500; // letters, the same as on the server

/** Whether the owner sits at the table. */
export const isInRoom = createStore(false, 'fxwright-in-room');

/** The owner comes in, sits down and takes part in the discussion. */
export function SayBar({ symbol }: { symbol: string }): ReactElement {
  const [text, setText] = useState('');
  const say = useSay();
  if (!isInRoom.use()) {
    return (
      <Button size="sm" onClick={() => isInRoom.set(true)}>
        <DoorOpen /> {t('Enter the room')}
      </Button>
    );
  }
  const send = (): void => {
    const said = text.trim();
    if (!said) return;
    setText('');
    say.mutate(
      { text: said, symbol },
      {
        onError: ({ message }) => {
          toast.error(message);
          setText(said);
        },
      },
    );
  };
  return (
    <form
      className="flex min-w-56 flex-1 items-center gap-1.5 rounded-xl border bg-popover p-1.5 shadow-lg focus-within:border-primary"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <Input
        value={text}
        maxLength={LONGEST}
        autoComplete="off"
        aria-label={t('Say something to the agents')}
        placeholder={t('Say something to the agents')}
        className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
        onChange={(event) => setText(event.target.value)}
      />
      <Button
        type="submit"
        size="icon-sm"
        aria-label={t('Send')}
        disabled={!text.trim() || say.isPending}
      >
        <SendHorizontal />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label={t('Leave the room')}
        onClick={() => isInRoom.set(false)}
      >
        <LogOut />
      </Button>
    </form>
  );
}
