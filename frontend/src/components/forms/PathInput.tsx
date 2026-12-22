import { useMutation } from '@tanstack/react-query';
import { FolderOpen, X } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { toast } from 'sonner';

import { pickFile } from '@/api/setup';
import { ActionButton } from '@/components/ActionButton';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { TextInput } from './TextInput';
import type { ControlProps } from './types';

interface Props {
  value: string;
  onChange: (path: string | null) => void;
  control: ControlProps;
}

/** A file on this computer, chosen in the window everybody knows. Typing is the way out. */
export function PathInput({ value, onChange, control }: Props): ReactElement {
  const [mustType, setMustType] = useState(false);
  const pick = useMutation({
    mutationFn: () => pickFile(value),
    onSuccess: ({ path }) => path && onChange(path),
    onError: (error) => {
      toast.error(error.message);
      setMustType(true); // from another device, or without a desktop
    },
  });
  if (mustType) {
    return (
      <TextInput
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value || null)}
        {...control}
      />
    );
  }
  const name = value.split(/[\\/]/).at(-1);
  return (
    <div className="grid gap-1.5">
      <div className="flex gap-1.5">
        <ActionButton
          id={control.id}
          aria-describedby={control['aria-describedby']}
          variant="outline"
          className="min-w-0 flex-1 justify-start"
          busy={pick.isPending}
          onClick={() => pick.mutate()}
        >
          <FolderOpen /> <span className="truncate">{name || t('Choose a file')}</span>
        </ActionButton>
        {value && (
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Clear the path')}
            onClick={() => onChange(null)}
          >
            <X />
          </Button>
        )}
      </div>
      {value && (
        <small className="truncate text-xs text-muted-foreground" title={value}>
          {value}
        </small>
      )}
    </div>
  );
}
