import { type ComponentProps, type ReactElement, useId } from 'react';

import { TextInput } from './TextInput';

const ZONES = Intl.supportedValuesOf('timeZone');

/** Free text with all known time zones as suggestions. */
export function ZoneInput(props: ComponentProps<typeof TextInput>): ReactElement {
  const list = useId();
  return (
    <>
      <TextInput spellCheck={false} autoComplete="off" list={list} {...props} />
      <datalist id={list}>
        {ZONES.map((zone) => (
          <option key={zone} value={zone} />
        ))}
      </datalist>
    </>
  );
}
