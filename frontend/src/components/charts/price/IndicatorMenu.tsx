import { Activity, Settings2, Trash2 } from 'lucide-react';
import type { ReactElement } from 'react';

import { type StudySpec, useIndicators } from '@/api/desk';
import type { IndicatorInfo } from '@/api/types';
import { NumberInput } from '@/components/forms/NumberInput';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/lib/i18n';

const GROUPS: [IndicatorInfo['group'], string][] = [
  ['trend', t('Trend')],
  ['oscillators', t('Oscillators')],
  ['volumes', t('Volumes')],
  ['bill_williams', 'Bill Williams'],
];

interface Props {
  studies: StudySpec[];
  onChange: (studies: StudySpec[]) => void;
}

const firstParams = ({ params }: IndicatorInfo): StudySpec['params'] =>
  Object.fromEntries(params.map((param) => [param.name, param.default]));

function Active({
  info,
  study,
  onChange,
  onRemove,
}: {
  info: IndicatorInfo;
  study: StudySpec;
  onChange: (params: StudySpec['params']) => void;
  onRemove: () => void;
}): ReactElement {
  return (
    <li className="flex items-center gap-2 px-2 py-1 text-xs">
      <span className="min-w-0 flex-1 truncate">{info.name}</span>
      {info.params.map(({ name, low, high }) => (
        <span key={name} className="w-14">
          <NumberInput
            aria-label={`${info.name}, ${name}`}
            title={name}
            className="h-7 px-1.5 text-xs"
            min={low}
            max={high}
            value={study.params[name]}
            onNumber={(value) => {
              if (value >= low && value <= high) {
                onChange({ ...study.params, [name]: value });
              }
            }}
          />
        </span>
      ))}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={t('Remove {name}', { name: info.name })}
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

/** Every indicator of MetaTrader 5, with a search. The active ones on top, with their numbers. */
export function IndicatorMenu({ studies, onChange }: Props): ReactElement {
  const { data: all = [] } = useIndicators();
  const replace = (index: number, params: StudySpec['params']): void =>
    onChange(studies.map((one, i) => (i === index ? { ...one, params } : one)));
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="xs">
          <Activity /> {t('Indicators')}
          {studies.length > 0 && (
            <span className="text-muted-foreground">{studies.length}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(24rem,92vw)] gap-0 p-0">
        {studies.length > 0 && (
          <section className="border-b py-1">
            <h3 className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground">
              <Settings2 aria-hidden className="size-3.5" /> {t('On this chart')}
            </h3>
            <ul>
              {studies.map((study, i) => {
                const info = all.find(({ id }) => id === study.id);
                return (
                  info && (
                    <Active
                      key={`${study.id}-${i}`}
                      info={info}
                      study={study}
                      onChange={(params) => replace(i, params)}
                      onRemove={() => onChange(studies.filter((_, k) => k !== i))}
                    />
                  )
                );
              })}
            </ul>
          </section>
        )}
        <Command>
          <CommandInput placeholder={t('Search an indicator')} />
          <CommandList className="max-h-72">
            <CommandEmpty>{t('Nothing found')}</CommandEmpty>
            {GROUPS.map(([group, name]) => (
              <CommandGroup key={group} heading={name}>
                {all
                  .filter((one) => one.group === group)
                  .map((info) => (
                    <CommandItem
                      key={info.id}
                      value={`${info.name} ${info.id}`}
                      onSelect={() =>
                        onChange([...studies, { id: info.id, params: firstParams(info) }])
                      }
                    >
                      {info.name}
                    </CommandItem>
                  ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
