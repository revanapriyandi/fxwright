/** Forex convention: the last digit of a 3 or 5 digit quote is a tenth of a pip. */
export function pipSize(tickSize: number): number {
  const digits = Math.round(-Math.log10(tickSize));
  return digits === 3 || digits === 5 ? tickSize * 10 : tickSize;
}
