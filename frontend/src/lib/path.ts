/** Read a value by its dotted path, such as "risk.max_daily_loss_pct". */
export function getPath(source: unknown, path: string): unknown {
  let at = source;
  for (const key of path.split('.')) at = (at as Record<string, unknown> | null)?.[key];
  return at;
}

/** A copy with one value changed. Untouched branches are shared, not copied. */
export function setPath<T extends object>(source: T, path: string, value: unknown): T {
  const [key, ...rest] = path.split('.');
  const branch = (source as Record<string, unknown>)[key];
  const next = rest.length
    ? setPath((branch ?? {}) as object, rest.join('.'), value)
    : value;
  return { ...source, [key]: next };
}
