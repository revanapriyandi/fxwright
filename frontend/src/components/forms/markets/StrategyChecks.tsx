import { CircleCheck } from 'lucide-react';
import { type ReactElement, useId } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { FieldLegend, FieldSet } from '@/components/ui/field';
import { t } from '@/lib/i18n';
import { strategyLabel } from '@/lib/names';

interface Props {
  all: string[];
  chosen: string[];
  /** What the evidence says, by strategy. */
  advice?: Partial<Record<string, string>>;
  onChange: (chosen: string[]) => void;
}

export function StrategyChecks({ all, chosen, advice, onChange }: Props): ReactElement {
  const id = useId();
  const toggle = (name: string): void =>
    onChange(all.filter((one) => (one === name) !== chosen.includes(one)));
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">{t('Strategies')}</FieldLegend>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
        {all.map((name) => {
          const label = strategyLabel(name);
          return (
            <label
              key={name}
              htmlFor={`${id}-${name}`}
              className="flex cursor-pointer gap-3 text-sm"
            >
              <Checkbox
                id={`${id}-${name}`}
                className="mt-0.5"
                checked={chosen.includes(name)}
                onCheckedChange={() => toggle(name)}
              />
              <span className="grid gap-0.5">
                <b className="font-medium">{label.name}</b>
                <small className="text-muted-foreground">{label.text}</small>
                {advice?.[name] && (
                  <small className="flex items-center gap-1 text-primary">
                    <CircleCheck aria-hidden className="size-3" /> {advice[name]}
                  </small>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </FieldSet>
  );
}
