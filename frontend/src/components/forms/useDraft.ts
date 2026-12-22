import { useMemo, useState } from 'react';

import { ApiError } from '@/api/client';
import type { FieldError, Settings, Values } from '@/api/types';
import { tx } from '@/lib/i18n';
import { getPath, setPath } from '@/lib/path';

type Secrets = Record<string, string>;

/** A copy of the configuration that can be edited freely, then saved or thrown away. */
export interface Draft {
  values: Values;
  /** New secrets only. An empty text removes the stored one. */
  secrets: Secrets;
  errors: FieldError[];
  changed: boolean;
  get: (path: string) => unknown;
  set: (path: string, value: unknown) => void;
  setSecret: (name: string, value: string | undefined) => void;
  isStored: (name: string) => boolean;
  hasSecret: (name: string) => boolean;
  errorAt: (path: string) => string | undefined;
  /** Attach the complaints of the server to their fields. */
  reject: (error: unknown) => void;
  reset: () => void;
}

function withSecret(secrets: Secrets, name: string, value: string | undefined): Secrets {
  const rest = Object.entries(secrets).filter(([key]) => key !== name);
  return Object.fromEntries(value === undefined ? rest : [...rest, [name, value]]);
}

export function useDraft(settings: Settings, initial: Values = settings.values): Draft {
  const [values, setValues] = useState(initial);
  const [secrets, setSecrets] = useState<Secrets>({});
  const [errors, setErrors] = useState<FieldError[]>([]);

  return useMemo(() => {
    const isStored = (name: string): boolean =>
      settings.secrets[name] && !(name in secrets);
    const edited = JSON.stringify(values) !== JSON.stringify(settings.values);
    return {
      values,
      secrets,
      errors,
      changed: edited || Object.keys(secrets).length > 0,
      get: (path) => getPath(values, path),
      set: (path, value) => setValues((old) => setPath(old, path, value)),
      setSecret: (name, value) => setSecrets((old) => withSecret(old, name, value)),
      isStored,
      hasSecret: (name) => isStored(name) || Boolean(secrets[name]),
      errorAt: (path) => {
        const found = errors.find((error) => error.path === path);
        return found && tx(found.message);
      },
      reject: (error) => setErrors(error instanceof ApiError ? error.fields : []),
      reset: () => {
        setValues(settings.values);
        setSecrets({});
        setErrors([]);
      },
    };
  }, [settings, values, secrets, errors]);
}
