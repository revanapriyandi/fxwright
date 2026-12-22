import { useBotAction } from '@/api/mutations';
import type { Status } from '@/api/types';
import { toast } from 'sonner';

import { useConfirm } from '@/components/confirm/context';
import { t } from '@/lib/i18n';

interface Controls {
  busy: boolean;
  start: () => void;
  stop: () => Promise<void>;
  halt: () => Promise<void>;
  resume: () => Promise<void>;
}

/** The buttons of the bot, each with the warning it deserves. */
export function useControls(status: Status): Controls {
  const { mutate, isPending } = useBotAction();
  const confirm = useConfirm();
  const act = (action: Parameters<typeof mutate>[0], said: string): void =>
    mutate(action, {
      onSuccess: () => toast.success(said),
      onError: (error) => toast.error(error.message),
    });

  return {
    busy: isPending,
    start: () => act('start', t('The AI is starting')),
    stop: async () => {
      const sure =
        !status.positions.length ||
        (await confirm({
          title: t('Stop the AI?'),
          text: t(
            'Open positions stay open. Their stop loss and target remain active at the broker, but nobody closes them early.',
          ),
          yes: t('Stop the AI'),
        }));
      if (sure) act('stop', t('The AI is stopping'));
    },
    halt: async () => {
      const text = status.bot.running
        ? t(
            'The AI closes its positions at the current price within seconds and opens nothing new until you allow it.',
          )
        : t(
            'The AI is off, so it cannot close positions now. They will be closed when it starts. To close them at once, use your broker.',
          );
      const title = t('Close everything and halt?');
      if (await confirm({ title, text, yes: t('Close and halt'), danger: true })) {
        act('halt', t('Trading is halted'));
      }
    },
    resume: async () => {
      const sure = await confirm({
        title: t('Allow trading again?'),
        text: t(
          'The limit below the highest equity starts counting again from the current equity.',
        ),
        yes: t('Allow trading'),
      });
      if (sure) act('resume', t('Trading is allowed again'));
    },
  };
}
