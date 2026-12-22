import { BookOpenText, FilePlus2 } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { usePlaybook } from '@/api/setup';
import type { PlaybookFile } from '@/api/types';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { Button } from '@/components/ui/button';
import { formatMoment } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { Across, Group } from '@/features/settings/Group';

import { RuleEditor } from './RuleEditor';
import { type Template, TEMPLATES } from './templates';

interface Open {
  /** Empty for a new file. */
  name: string;
  draft: Template;
}

const FileList = ({
  files,
  current,
  onOpen,
}: {
  files: PlaybookFile[];
  current?: string;
  onOpen: (open: Open) => void;
}): ReactElement => (
  <ul className="grid content-start gap-1">
    {files.map(({ name, text, time }) => (
      <li key={name}>
        <button
          type="button"
          aria-current={name === current || undefined}
          onClick={() => onOpen({ name, draft: { name, text } })}
          className={cn(
            'grid w-full gap-0.5 rounded-md px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
            name === current && 'bg-primary/15 font-medium',
          )}
        >
          <span className="truncate">{name}.md</span>
          <small className="font-normal text-muted-foreground">
            {formatMoment(time)}
          </small>
        </button>
      </li>
    ))}
    <li className="grid gap-1 pt-2">
      <p className="px-3 text-xs text-muted-foreground">{t('New from a template')}</p>
      {TEMPLATES.map((draft) => (
        <Button
          key={draft.name}
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => onOpen({ name: '', draft })}
        >
          <FilePlus2 /> {draft.name}
        </Button>
      ))}
    </li>
  </ul>
);

/** The owner's rules, strategies and wishes in plain words. The AI reads them every time. */
export function PlaybookPart(): ReactElement {
  const files = usePlaybook();
  const [open, setOpen] = useState<Open | null>(null);
  return (
    <Across>
      <Group
        title={t('Playbook')}
        Icon={BookOpenText}
        hint={t(
          'Markdown files that the AI follows at every decision and in every conversation. A change counts at once. They can make it more careful, but never lift a limit under Risk.',
        )}
      >
        <Loaded query={files} size="h-80">
          {(list) => {
            const shown =
              open ?? (list[0] ? { name: list[0].name, draft: list[0] } : null);
            return (
              <div className="grid gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
                <FileList files={list} current={shown?.name} onOpen={setOpen} />
                {shown ? (
                  <RuleEditor
                    key={`${shown.name}-${shown.draft.name}`}
                    saved={shown.name}
                    draft={shown.draft}
                    onSaved={(name, text) => setOpen({ name, draft: { name, text } })}
                    onRemoved={() => setOpen(null)}
                  />
                ) : (
                  <Nothing Icon={BookOpenText} title={t('No rules yet')}>
                    {t('Start from a template and write as you would tell a person.')}
                  </Nothing>
                )}
              </div>
            );
          }}
        </Loaded>
      </Group>
    </Across>
  );
}
