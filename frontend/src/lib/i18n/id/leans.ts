/** How well an agent knows where the price goes first. */
export const LEANS: Partial<Record<string, string>> = {
  'Direction: nothing judged yet': 'Tebakan arah: belum ada yang dinilai',
  'Direction: right {n} of {all} times ({pct}), {verdict}':
    'Tebakan arah: benar {n} dari {all} ({pct}), {verdict}',
  'it was {pct} sure on average': 'rata-rata ia yakin {pct}',
  'from {n} markets': 'dari {n} pasar',
  'better than guessing': 'lebih baik dari menebak',
  'worse than guessing': 'lebih buruk dari menebak',
  'no different from guessing so far': 'sejauh ini sama seperti menebak',
  'too early to tell': 'terlalu dini untuk dinilai',
};
