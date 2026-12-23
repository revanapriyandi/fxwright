// What the engine writes about the agents and about unexpected events.
const SIDES = { buy: 'beli', sell: 'jual' } as const;

const byHand = (end: string): [RegExp, string][] =>
  Object.entries(SIDES).map(([side, name]) => [
    new RegExp(`^${side} (.+) lot, opened by hand, was ${end}$`),
    `posisi ${name} $1 lot milik Anda ${end === 'closed' ? 'ditutup' : 'diubah'}`,
  ]);

export const TEAM_RULES: [pattern: RegExp, text: string][] = [
  [/^wait: (.+)$/s, 'Menunggu. $1'],
  [/^buy: (.+)$/s, 'Beli. $1'],
  [/^sell: (.+)$/s, 'Jual. $1'],
  [/^close: (.+)$/s, 'Tutup. $1'],
  ...byHand('closed'),
  ...byHand('changed'),
  [/^buy (.+) lot, opened by hand, is new$/, 'Anda membuka posisi beli $1 lot'],
  [/^sell (.+) lot, opened by hand, is new$/, 'Anda membuka posisi jual $1 lot'],
  [/^risk (.+)% of (.+)%, today (.+)%$/, 'risiko $1% dari $2%, hari ini $3%'],
  [/^(\d+) positions guarded$/, 'menjaga $1 posisi'],
  [/^reads (\d+) headlines for (.+)$/, 'membaca $1 berita untuk $2'],
  [/^(\d+) headlines read, (\d+) matter$/, '$1 berita dibaca, $2 penting'],
  [/^(.+) is (.+) from ([\d.]+)$/, '$1 berjarak $2 dari $3'],
  [/^next look in (\d+) min$/, 'cek lagi $1 menit lagi'],
  [/^It got one at (.+)\.$/, 'Stop dipasang di $1.'],
  [/^\+(.+) moved in$/, '$1 masuk ke akun'],
  [/^-(.+) moved out$/, '$1 keluar dari akun'],
  [
    /^(.+) of the equity is in use as margin$/,
    '$1 ekuitas sedang terpakai sebagai margin',
  ],
  [
    /^the price moved (.+) usual bars at once$/,
    'harga bergerak $1 kali rentang bar biasa sekaligus',
  ],
  [/^no reply to an order: (.*)$/, 'order tidak dibalas: $1'],
  [/^the broker rejected an order: (.*)$/, 'pialang menolak order: $1'],
  [/^filled only in part: (.+) to (.+) lot$/, 'hanya terisi sebagian: $1 menjadi $2 lot'],
  [/^changed in size: (.+) to (.+) lot$/, 'ukurannya berubah: $1 menjadi $2 lot'],
  [/^stop moved: (.+) to (.+)$/, 'stop dipindah: $1 ke $2'],
  [/^target moved: (.+) to (.+)$/, 'target dipindah: $1 ke $2'],
  [
    /^the last (\d+) views of the AI were good on the whole$/,
    '$1 pandangan terakhir AI secara keseluruhan baik',
  ],
  [
    /^It decides again, with half the size for (\d+) trades\.$/,
    'AI memutuskan lagi, dengan setengah ukuran untuk $1 transaksi.',
  ],
  [
    /^(.+) rests for (\d+) more minutes after its last trade$/,
    '$1 jeda $2 menit lagi setelah transaksi terakhir',
  ],
  [
    /^(\d+) losing trades in (.+) today, it pauses until tomorrow$/,
    '$1 transaksi rugi di $2 hari ini, berhenti sampai besok',
  ],
  [
    /^open positions already risk (.+), the limit is (.+)$/,
    'posisi terbuka sudah berisiko $1, batasnya $2',
  ],
  [/^above the leverage limit of (.+)$/, 'melebihi batas leverage $1'],
  [
    /^the spread is (.+) times the usual one of this hour$/,
    'spread $1 kali biasanya pada jam ini',
  ],
  [
    /^(.+) alone is no reason, neither the model nor a strategy agrees$/,
    '$1 saja bukan alasan, model dan strategi tidak ada yang searah',
  ],
  [
    /^(.+) is just out, waits for the first full bar$/,
    '$1 baru dirilis, menunggu satu bar penuh',
  ],
  [/^(.+) in the last bar, half size$/, '$1 di bar terakhir, setengah ukuran'],
  [/^(.+) within one bar, half size$/, '$1 dalam satu bar lagi, setengah ukuran'],
  [
    /^the last bar was (.+) times as large, half size$/,
    'bar terakhir $1 kali lebih besar, setengah ukuran',
  ],
  [
    /^the last bar was (.+) times as large as usual$/,
    'bar terakhir $1 kali lebih besar dari biasanya',
  ],
  [/^Not in the evidence: (.+)$/, 'Tidak ada di bukti: $1'],
  [/^(.+) speaks against it$/, '$1 menentangnya'],
  [/^(.+) \(not counted\)$/, '$1 (tidak dihitung)'],
  [/^(\S+) opened (.+) lot$/, '$1 dibuka $2 lot'],
  [/^(\S+) closed$/, '$1 ditutup'],
];

export const TEAM_FIXED: Partial<Record<string, string>> = {
  'The limits have more room again.': 'Batas risiko lega kembali.',
  'It counts in the limits for risk and leverage from now on.':
    'Mulai sekarang dihitung dalam batas risiko dan leverage.',
  'It counts in the limits for risk and leverage from now on. It has no stop loss: better add one. It is counted as a 3% move.':
    'Mulai sekarang dihitung dalam batas risiko dan leverage. Belum ada stop loss: sebaiknya dipasang. Risikonya dihitung sebesar gerak 3%.',
  'the position opened by hand had no stop loss':
    'posisi yang Anda buka tidak punya stop loss',
  'Losses in percent stay as they were, and sizes follow the new equity.':
    'Persentase rugi tetap, dan ukuran transaksi mengikuti ekuitas baru.',
  'Nothing new opens until it is below the limit.':
    'Tidak ada posisi baru sampai turun di bawah batas.',
  'Open positions are judged again now. New ones wait until the bar has closed.':
    'Posisi terbuka dinilai ulang sekarang. Posisi baru menunggu bar tutup.',
  'Looks the order up at the broker first. Nothing is sent again meanwhile.':
    'Order dicari dulu di pialang. Selama itu tidak ada yang dikirim ulang.',
  'No trade. The next bar is judged afresh.':
    'Tidak ada transaksi. Bar berikutnya dinilai dari awal.',
  'The journal and all limits follow the position as it is now.':
    'Jurnal dan semua batas mengikuti posisi yang sekarang.',
  'Nothing opens. Stops, targets and loss limits go on working without it.':
    'Tidak ada posisi baru. Stop, target, dan batas rugi tetap bekerja tanpa AI.',
  'the trades of the AI lost clearly': 'transaksi AI jelas merugi',
  'It only thinks along from now on, the proven strategies decide, and the models learn again. It returns when its views have been good for a while.':
    'AI kini hanya ikut berpikir, strategi terbukti yang memutuskan, dan model belajar lagi. AI kembali setelah pandangannya membaik.',
  'the trained model now points the other way':
    'model terlatih kini menunjuk arah sebaliknya',
  'the AI only thinks along until its views are good again':
    'AI hanya ikut berpikir sampai pandangannya membaik',
  'calendar unavailable, half size': 'kalender tidak tersedia, setengah ukuran',
  'nothing within one bar': 'tidak ada dalam satu bar',
  'too few bars to tell': 'bar terlalu sedikit untuk dinilai',
  'the last bar was of normal size': 'bar terakhir berukuran normal',
  'The trained model gave no figure.': 'Model terlatih tidak memberi angka.',
  'The calendar of events could not be loaded.': 'Kalender berita tidak bisa dimuat.',
  'The newest headline is more than three hours old.':
    'Berita terbaru sudah lebih dari tiga jam.',
  'no agent decides for this market': 'tidak ada agen yang memutuskan untuk pasar ini',
  'the market is closed until Sunday night': 'pasar tutup sampai Minggu malam',
  'watches every price': 'memantau setiap harga',
  'Only the team of agents opens positions by itself. Use control_bot with `decide` to have it decide right now.':
    'Hanya tim agen yang boleh membuka posisi sendiri. Tim bisa dipanggil untuk memutuskan sekarang.',
  'The AI could not answer. Try again.': 'AI tidak bisa menjawab. Coba lagi.',
  'Within limits.': 'Masih dalam batas.',
  'Nothing that matters now.': 'Tidak ada yang penting saat ini.',
};
