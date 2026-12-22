import type { ReactElement } from 'react';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { FieldLayout } from './FieldLayout';
import { TextInput } from './TextInput';
import type { Field } from './types';
import type { Draft } from './useDraft';

function placeholder(draft: Draft, name: string): string {
  if (draft.isStored(name)) return t('Saved. Type to replace it.');
  return draft.secrets[name] === '' ? t('Will be removed when you save.') : '';
}

/** A stored secret is never shown. It can only be replaced or removed. */
export function SecretField({
  draft,
  field,
}: {
  draft: Draft;
  field: Field;
}): ReactElement {
  const { path: name, visible, ...texts } = field;
  const forget = (
    <Button
      variant="link"
      size="sm"
      className="justify-self-start px-0"
      onClick={() => draft.setSecret(name, '')}
    >
      {t('Remove the saved value')}
    </Button>
  );
  return (
    <FieldLayout
      {...texts}
      path={name}
      error={draft.errorAt(name)}
      below={draft.isStored(name) && forget}
    >
      {(props) => (
        <TextInput
          type={visible ? 'text' : 'password'}
          autoComplete={visible ? 'off' : 'new-password'}
          spellCheck={false}
          placeholder={placeholder(draft, name)}
          value={draft.secrets[name] ?? ''}
          onChange={(event) => draft.setSecret(name, event.target.value || undefined)}
          {...props}
        />
      )}
    </FieldLayout>
  );
}
