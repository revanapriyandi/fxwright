export interface Field {
  /** Dotted path in the configuration, or the name of a secret. */
  path: string;
  label: string;
  help?: string;
  kind?:
    | 'text'
    | 'number'
    | 'switch'
    | 'select'
    | 'secret'
    | 'list'
    | 'zone'
    | 'area'
    | 'path';
  /** A secret that may be read while typing, such as an account number. */
  visible?: boolean;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  /** An amount in the currency of the account. */
  money?: boolean;
  /** Shown as value * scale, for example 100 for a share shown in percent. */
  scale?: number;
  options?: [value: string, text: string][];
  optional?: boolean;
}

/** What connects a control with its label, help, error and unit. */
export interface ControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  /** Shares its border with a unit. */
  grouped?: boolean;
}
