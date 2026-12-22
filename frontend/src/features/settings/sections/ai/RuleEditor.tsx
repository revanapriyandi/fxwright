import { Eye, Pencil, Save, Trash2 } from 'lucide-react';
import { type ReactElement, useId, useState } from 'react';
import { toast } from 'sonner';

import { useChangePlaybook } from '@/api/setup';
import { ActionButton } from '@/components/ActionButton';
import { Choice } from '@/components/Choice';
import { useConfirm } from '@/components/confirm/context';
import { Prose } from '@/components/Prose';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

import type { Template } from './templates';

const LONGEST = 8000;
type View = 'write' | 'read';

interface Props {
  /** The name on disk, or empty for a new file. */
  saved: string;
  draft: Template;
  onSaved: (name: string, text: string) => void;
  onRemoved: () => void;
}

const VIEWS = [
  ['write', t('Write')],
  ['read', t('Read')],
] as const;

/** The AI reads only so much, so the owner sees how much is left. */
function Length({ view, length }: { view: View; length: number }): ReactElement {
  const Icon = view === 'write' ? Pencil : Eye;
  return (
    <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
      <Icon aria-hidden className="size-3.5" />
      {t('{n} of {all} characters', {
        n: formatNumber(length, 0),
        all: formatNumber(LONGEST, 0),
      })}
    </span>
  );
}

/** One Markdown file: write it, or read it the way it looks. */
export function RuleEditor({ saved, draft, onSaved, onRemoved }: Props): ReactElement {
  const id = useId();
  const [name, setName] = useState(draft.name);
  const [text, setText] = useState(draft.text);
  const [view, setView] = useState<View>('write');
  const change = useChangePlaybook();
  const confirm = useConfirm();

  const save = (): void =>
    change.mutate(
      { write: { name, text } },
      {
        onSuccess: () => {
          // Another name makes a new file, so the old one goes.
          if (saved && saved !== name) change.mutate({ remove: saved });
          toast.success(t('Saved. The AI follows it from now on.'));
          onSaved(name, text);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  const remove = async (): Promise<void> => {
    const question = {
      title: t('Delete {name}?', { name: `${saved}.md` }),
      text: t('The AI no longer follows these rules.'),
      yes: t('Delete'),
      danger: true,
    };
    if (await confirm(question))
      change.mutate({ remove: saved }, { onSuccess: onRemoved });
  };

  return (
    <div className="grid min-w-0 content-start gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid min-w-40 flex-1 gap-1.5">
          <Label htmlFor={`${id}-name`}>{t('Name of the file')}</Label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <Choice label={t('View')} options={VIEWS} value={view} onPick={setView} />
      </div>
      {view === 'write' ? (
        <Textarea
          aria-label={t('Rules in Markdown')}
          rows={16}
          maxLength={LONGEST}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="font-mono text-sm leading-relaxed"
        />
      ) : (
        <div className="min-h-80 rounded-lg border bg-muted/30 p-4">
          <Prose text={text} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton
          busy={change.isPending}
          disabled={!name.trim() || !text.trim()}
          onClick={save}
        >
          <Save /> {t('Save')}
        </ActionButton>
        {saved && (
          <Button variant="ghost" onClick={() => void remove()}>
            <Trash2 /> {t('Delete')}
          </Button>
        )}
        <Length view={view} length={text.length} />
      </div>
    </div>
  );
}
