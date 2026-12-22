type Cell = string | number | null;

/** Quotes every text, and disarms what a spreadsheet would run as a formula. */
function escape(cell: Cell): string {
  if (typeof cell === 'number') return String(cell);
  const text = (cell ?? '').replace(/^([=+\-@\t])/, "'$1");
  return `"${text.replaceAll('"', '""')}"`;
}

export const toCsv = (rows: Cell[][]): string =>
  rows.map((row) => row.map(escape).join(',')).join('\r\n');

export function download(name: string, content: string, type = 'text/csv'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  downloadUrl(name, url);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadUrl(name: string, url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}
