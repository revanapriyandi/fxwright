import { Check } from 'lucide-react';
import type { ReactElement } from 'react';

import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  options: [id: string, name: string][];
  /** None stands for all of them. */
  picked: string[];
  onPick: (picked: string[]) => void;
}

/** Any number out of a few. Taking away the last one means all again. */
export function Picks({ label, options, picked, onPick }: Props): ReactElement {
  const isAll = picked.length === 0;
  const toggle = (id: string): void => {
    const now = isAll ? options.map(([one]) => one) : picked;
    const next = now.includes(id) ? now.filter((one) => one !== id) : [...now, id];
    onPick(next.length === options.length ? [] : next);
  };
  return (
    <div role="group" aria-label={label} className="grid gap-1.5">
      <span className="text-sm font-medium">
        {label}
        {isAll && (
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {t('everything')}
          </span>
        )}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([id, name]) => {
          const isOn = isAll || picked.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggle(id)}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring',
                isOn ? 'border-primary/60 bg-primary/10' : 'text-muted-foreground',
              )}
            >
              {isOn && <Check aria-hidden className="size-3.5 text-primary" />}
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
