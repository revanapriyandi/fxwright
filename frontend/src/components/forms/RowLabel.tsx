import { createElement, type ReactElement } from 'react';

import { HelpTip } from '@/components/HelpTip';
import { FieldLabel } from '@/components/ui/field';
import { t } from '@/lib/i18n';

import { iconOf } from './icons';

interface Props {
  htmlFor: string;
  label: string;
  help?: string;
  optional?: boolean;
  /** Decides the icon. */
  path?: string;
}

/** The name of a setting. In a list it gets an icon, and its explanation a question mark. */
export const RowLabel = ({
  htmlFor,
  label,
  help,
  optional,
  path,
}: Props): ReactElement => (
  <span className="flex min-w-0 items-center gap-1.5">
    {path &&
      createElement(iconOf(path), {
        'aria-hidden': true,
        className: 'hidden size-4 shrink-0 text-muted-foreground in-data-rows:block',
      })}
    <FieldLabel htmlFor={htmlFor} className="w-auto">
      {label}
      {optional && (
        <span className="font-normal text-muted-foreground in-data-rows:hidden">
          ({t('optional')})
        </span>
      )}
    </FieldLabel>
    {help && <HelpTip about={label} text={help} className="hidden in-data-rows:grid" />}
  </span>
);
