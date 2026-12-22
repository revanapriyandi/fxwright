/** The sum so far, after each value. */
export function runningTotal(values: number[]): number[] {
  let total = 0;
  return values.map((value) => (total += value));
}
