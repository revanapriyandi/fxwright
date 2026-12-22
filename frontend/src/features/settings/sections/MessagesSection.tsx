import { MessageCircle, Send } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { toast } from 'sonner';

import { post } from '@/api/client';
import { ActionButton } from '@/components/ActionButton';
import { TELEGRAM } from '@/components/forms/fields/telegram';
import { TelegramHelp } from '@/components/forms/TelegramHelp';
import { t } from '@/lib/i18n';

import { FieldGroup } from '../FieldGroup';
import type { SectionProps } from '../types';

export function MessagesSection({ draft }: SectionProps): ReactElement {
  const test = useMutation({
    mutationFn: () => post('telegram'),
    onSuccess: () => toast.success(t('Sent. Look at your Telegram.')),
    onError: (error) => toast.error(error.message),
  });
  const canTest = !draft.changed && TELEGRAM.every(({ path }) => draft.isStored(path));
  return (
    <FieldGroup
      title="Telegram"
      Icon={MessageCircle}
      hint={t(
        'Trades with a chart, a daily summary, and trouble. Leave empty for no messages.',
      )}
      draft={draft}
      fields={TELEGRAM}
    >
      <TelegramHelp />
      {canTest && (
        <ActionButton
          variant="outline"
          className="justify-self-start"
          busy={test.isPending}
          onClick={() => test.mutate()}
        >
          <Send /> {t('Send a test message')}
        </ActionButton>
      )}
    </FieldGroup>
  );
}
