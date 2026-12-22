import { Plus } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import type { AiProvider } from '@/api/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { t } from '@/lib/i18n';

import { ProviderGrid } from './ProviderGrid';

interface Props {
  all: AiProvider[];
  onAdd: (provider: AiProvider) => void;
}

/** Adds one more AI: another provider, another account, or another model. */
export function AddConnection({ all, onAdd }: Props): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> {t('Add an AI')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('Add an AI')}</DialogTitle>
          <DialogDescription>
            {t('Choose the same one again for a second account or another model.')}
          </DialogDescription>
        </DialogHeader>
        <ProviderGrid
          all={all}
          onPick={(provider) => {
            onAdd(provider);
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
