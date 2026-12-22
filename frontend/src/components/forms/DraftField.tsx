import type { ReactElement } from 'react';

import { Textarea } from '@/components/ui/textarea';

import { FieldLayout } from './FieldLayout';
import { PathInput } from './PathInput';
import { ScaledNumber } from './ScaledNumber';
import { SecretField } from './SecretField';
import { Select } from './Select';
import { Switch } from './Switch';
import { TextInput } from './TextInput';
import type { ControlProps, Field } from './types';
import type { Draft } from './useDraft';
import { ZoneInput } from './ZoneInput';

interface Props {
  draft: Draft;
  field: Field;
}

function Control({
  draft,
  field,
  control,
}: Props & { control: ControlProps }): ReactElement {
  const stored = draft.get(field.path);
  const text = stored === null || stored === undefined ? '' : String(stored);
  const write = (value: string): void => draft.set(field.path, value);

  switch (field.kind) {
    case 'number':
      return <ScaledNumber {...{ draft, field, control }} />;
    case 'select':
      return (
        <Select options={field.options ?? []} value={text} onPick={write} {...control} />
      );
    case 'zone':
      return (
        <ZoneInput value={text} onChange={(e) => write(e.target.value)} {...control} />
      );
    case 'area':
      return (
        <Textarea
          rows={5}
          maxLength={2000}
          value={text}
          onChange={(e) => write(e.target.value)}
          id={control.id}
          aria-describedby={control['aria-describedby']}
        />
      );
    case 'path':
      return (
        <PathInput
          value={text}
          onChange={(path) => draft.set(field.path, path)}
          control={control}
        />
      );
    case 'list':
      return (
        <Textarea
          rows={3}
          spellCheck={false}
          value={(stored as string[]).join('\n')}
          onChange={(e) => draft.set(field.path, e.target.value.split('\n'))}
          id={control.id}
          aria-describedby={control['aria-describedby']}
        />
      );
    default:
      return (
        <TextInput
          spellCheck={false}
          autoComplete="off"
          value={text}
          onChange={(e) =>
            draft.set(field.path, e.target.value || (field.optional ? null : ''))
          }
          {...control}
        />
      );
  }
}

/** One field of the configuration, bound to a draft. */
export function DraftField({ draft, field }: Props): ReactElement {
  const { path, kind, label, help, unit, optional } = field;
  if (kind === 'secret') return <SecretField draft={draft} field={field} />;
  if (kind === 'switch') {
    const on = Boolean(draft.get(path));
    return (
      <Switch {...{ path, label, help, on }} onChange={(next) => draft.set(path, next)} />
    );
  }
  return (
    <FieldLayout
      {...{ path, label, help, unit, optional }}
      wide={kind === 'area' || kind === 'list'}
      error={draft.errorAt(path)}
    >
      {(control) => <Control {...{ draft, field, control }} />}
    </FieldLayout>
  );
}

export const DraftFields = ({ draft, fields }: { draft: Draft; fields: Field[] }) => (
  <>
    {fields.map((field) => (
      <DraftField key={field.path} draft={draft} field={field} />
    ))}
  </>
);
