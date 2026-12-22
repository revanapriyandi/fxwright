import type { LucideIcon } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

import { DraftFields } from '@/components/forms/DraftField';
import type { Field } from '@/components/forms/types';
import type { Draft } from '@/components/forms/useDraft';

import { Group } from './Group';

interface Props {
  title: string;
  Icon?: LucideIcon;
  hint?: string;
  draft: Draft;
  fields: Field[];
  /** Shown above the fields. */
  children?: ReactNode;
}

/** A titled list of settings, one per line. */
export const FieldGroup = (props: Props): ReactElement => (
  <Group title={props.title} Icon={props.Icon} hint={props.hint}>
    {props.children}
    <DraftFields draft={props.draft} fields={props.fields} />
  </Group>
);
