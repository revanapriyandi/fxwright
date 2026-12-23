import { FlaskConical, Save, Trash2 } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { useAttempt } from '@/api/team';
import type { Settings } from '@/api/types';
import type { Attempt, Member } from '@/api/types/team';
import { ActionButton } from '@/components/ActionButton';
import { Note } from '@/components/Note';
import { actionName, agentName } from '@/components/team/look';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/lib/i18n';

import { MemberFields } from './MemberFields';
import { useSaveMembers } from './useSaveMembers';

function answerOf({ answer, seconds }: Attempt): string {
  if (!answer) return t('No answer');
  const text = answer.findings
    ? answer.findings.map(({ what }) => what).join('; ') || t('Nothing that matters now.')
    : `${actionName(answer.action ?? 'none')}. ${answer.reason ?? ''}`;
  return `${text} (${t('{n} s', { n: seconds })})`;
}

interface Props {
  member: Member;
  settings: Settings;
  onClose: () => void;
}

/** Everything the owner can decide about one agent, with a try before it is saved. */
export function MemberDialog({ member, settings, onClose }: Props): ReactElement {
  const [draft, setDraft] = useState(member);
  const change = (update: Partial<Member>): void =>
    setDraft((old) => ({ ...old, ...update }));
  const attempt = useAttempt();
  const { save, isSaving, error } = useSaveMembers(settings, onClose);
  const isNew = !member.id;
  const isGiven = member.role !== 'second';
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isNew ? t('New agent') : agentName(member.name)}</DialogTitle>
          <DialogDescription>
            {isGiven
              ? t('Part of every decision. The limits stay with the code.')
              : t('It can shrink or cancel a trade, never open or enlarge one.')}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <MemberFields draft={draft} settings={settings} change={change} />
          {attempt.data && <Note tone="info">{answerOf(attempt.data)}</Note>}
          {(attempt.error ?? error) && (
            <Note tone="bad">{(attempt.error ?? error)?.message}</Note>
          )}
        </div>
        <DialogFooter className="flex-wrap sm:justify-start">
          <ActionButton
            busy={isSaving}
            disabled={!draft.name.trim()}
            onClick={() => save(draft, member.id)}
          >
            <Save /> {t('Save')}
          </ActionButton>
          <ActionButton
            variant="outline"
            busy={attempt.isPending}
            disabled={!draft.name.trim()}
            onClick={() => attempt.mutate({ ...draft, id: draft.id || 'new' })}
          >
            <FlaskConical /> {t('Try it now')}
          </ActionButton>
          {!isNew && !isGiven && (
            <Button
              variant="ghost"
              className="sm:ml-auto"
              onClick={() => save(null, member.id)}
            >
              <Trash2 /> {t('Remove')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
