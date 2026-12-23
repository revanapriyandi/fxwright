// Messages the Python side writes. They contain numbers, so they are matched by pattern.
import { FIXED, SUBJECTS } from './id/server';
import { TEAM_FIXED, TEAM_RULES } from './id/teamRules';

type Rule = [pattern: RegExp, text: string];

const RULES: Rule[] = [
  [/^there is already a position in (.+)$/, 'sudah ada posisi di $1'],
  [
    /^(.+) files are the most\. Combine some of them\.$/,
    'Paling banyak $1 berkas. Gabungkan beberapa.',
  ],
  [
    /^Keep it under (.+) characters, so that the AI reads all of it\.$/,
    'Paling panjang $1 karakter, supaya AI membaca semuanya.',
  ],
  [/^The order was not carried out: (.+)\.$/, 'Order tidak dijalankan: $1.'],
  [/^wait\. (.+)$/, 'Menunggu. $1'],
  [/^buy\. (.+)$/, 'Beli. $1'],
  [/^sell\. (.+)$/, 'Jual. $1'],
  [/^close\. (.+)$/, 'Tutup. $1'],
  [/^market is in trend$/, 'pasar sedang tren'],
  [/^market is in range$/, 'pasar sedang mendatar'],
  [/^market is in chaos$/, 'pasar sedang liar'],
  [/^buy, trend$/, 'sinyal beli saat pasar tren'],
  [/^buy, range$/, 'sinyal beli saat pasar mendatar'],
  [/^buy, chaos$/, 'sinyal beli saat pasar liar'],
  [/^sell, trend$/, 'sinyal jual saat pasar tren'],
  [/^sell, range$/, 'sinyal jual saat pasar mendatar'],
  [/^sell, chaos$/, 'sinyal jual saat pasar liar'],
  [/^spread eats (.+) of the stop$/, 'spread memakan $1 dari jarak stop'],
  [/^win chance (.+), break-even (.+)$/, 'peluang menang $1, titik impas $2'],
  [
    /^expected result (.+): it names a chance of (.+), its record makes that (.+), it takes (.+)$/,
    'nilai harapan $1: AI menyebut peluang $2, menurut catatannya $3, yang dibutuhkan $4',
  ],
  [/^cannot work on (.+) bars$/, 'tidak bisa bekerja di bar $1'],
  [/^clearly loses in (.+): (.+) a trade$/, 'jelas merugi di $1: $2 per transaksi'],
  [/^only (.+) test trades, need (.+)$/, 'baru $1 transaksi uji, perlu $2'],
  [/^profit factor (.+) < (.+)$/, 'faktor untung $1, perlu $2'],
  [/^loses money if costs rise by (.+)$/, 'rugi bila biaya naik $1'],
  [/^confidence (.+) < (.+)$/, 'keyakinan $1, perlu $2'],
  [/^loss probability (.+) > (.+)$/, 'peluang rugi $1, paling tinggi $2'],
  [/^The limit of (.+) is used up\.$/, 'Jatah $1 habis.'],
  [/^(.+) decides now instead of (.+)$/, '$1 sekarang memutuskan, menggantikan $2'],
  [/^(.+) did not answer(?: \(.+\))?\.$/, '$1 tidak menjawab.'],
  [/^The idea of the AI cannot be tested: (.+)$/, 'Ide dari AI tidak bisa diuji: $1'],
  [/^VIX (.+), calm$/, 'VIX $1, tenang'],
  [/^VIX (.+), half size$/, 'VIX $1, setengah ukuran'],
  [/^VIX (.+), markets in panic$/, 'VIX $1, pasar panik'],
  [/^daily loss limit of (.+) reached$/, 'batas rugi harian $1 tercapai'],
  [/^(\d+) positions already open$/, 'sudah ada $1 posisi terbuka'],
  [/^(\d+) losing trades today$/, '$1 transaksi rugi hari ini'],
  [/^drawdown (.+) reached the (.+) limit$/, 'penurunan $1 mencapai batas $2'],
  [/^equity (.+) at or below floor (.+)$/, 'ekuitas $1 menyentuh batas bawah $2'],
  [
    /^minimum lot (.+) risks (.+) of equity, above the (.+) cap$/,
    'lot minimum $1 mempertaruhkan $2 ekuitas, di atas batas $3',
  ],
  [/^account is (.+), mode is (.+), equity (.+)$/, 'akun $1, mode $2, ekuitas $3'],
  [
    /^last quote is (.+) h from the local clock$/,
    'harga terakhir berselisih $1 jam dari jam komputer',
  ],
  [
    /^last quote is (.+) h from the local clock; fix broker\.server_offset_hours$/,
    'harga terakhir berselisih $1 jam dari jam komputer; ubah Tambahan jam di pengaturan Lanjutan',
  ],
  [/^typical trade impossible, (.+)$/, 'transaksi biasa tidak mungkin, $1'],
  [/^answered in (\d+) s$/, 'menjawab dalam $1 detik'],
  [/^(\d+) headlines from the last 24 hours$/, '$1 berita dari 24 jam terakhir'],
  [
    /^(\d+) opened by hand, counted as (.+) risk of at most (.+)$/,
    '$1 posisi dibuka manual, dihitung sebagai risiko $2 dari batas $3',
  ],
  [/^typical trade (.+) lot, risk (.+)$/, 'transaksi biasa $1 lot, risiko $2'],
  [/^Practice mode has no (.+)$/, 'Mode latihan tidak punya $1'],
  [
    /^Symbol (.+) does not exist at this broker\. Check its suffix\.$/,
    'Simbol $1 tidak ada di pialang ini. Periksa akhirannya.',
  ],
  [/^MT5 connection failed: (.+)$/, 'MetaTrader 5 tidak bisa disambung: $1'],
  [/^Input should be greater than or equal to (.+)$/, 'Minimal $1'],
  [/^Input should be greater than (.+)$/, 'Harus lebih besar dari $1'],
  [/^Input should be less than or equal to (.+)$/, 'Maksimal $1'],
  [/^Input should be less than (.+)$/, 'Harus lebih kecil dari $1'],
  [/^Input should be a valid (number|integer).*$/, 'Isi dengan angka'],
  [
    /^unknown time zone '(.*)', use a name like (.+)$/,
    "Zona waktu '$1' tidak dikenal, contoh: $2",
  ],
  [/^opened (.+) lot at (.+)$/, 'terbuka $1 lot di harga $2'],
  [/^closed again, result (.+)$/, 'ditutup lagi, hasil $1'],
  [/^test order refused, (.+)$/, 'order percobaan ditolak, $1'],
  [/^ticket (\d+) is not in the position list$/, 'tiket $1 tidak ada di daftar posisi'],
  [/^close ticket (\d+) by hand, (.+)$/, 'tutup tiket $1 secara manual, $2'],
  [/^The package could not be installed: (.+)$/s, 'Paket tidak bisa dipasang: $1'],
  [/^not reachable \((.+)\)$/, 'tidak bisa dihubungi ($1)'],
  [/^(\S+) is ready$/, '$1 siap'],
  [/^cannot import .+: (.+)$/, 'Berkas tidak bisa dibaca: $1'],
  [
    /^Connect (.+) first, in the settings under AI\.$/,
    'Sambungkan $1 dulu, di Pengaturan bagian AI.',
  ],
  [/^The limit of (.+) is used up\.$/, 'Limit $1 sudah habis.'],
  [
    /^(.+) \(not counted, its doubts were wrong too often\)$/,
    '$1 (tidak dihitung, keraguannya terlalu sering salah)',
  ],
  [/^(.+) refused the key\.$/, '$1 menolak kuncinya.'],
  [
    /^(.+) refused the request \(HTTP (\d+)\)\.(.*)$/s,
    '$1 menolak permintaan (HTTP $2).$3',
  ],
  [
    /^(.+) gave an answer that cannot be used\.$/,
    'Jawaban $1 tidak bisa dipakai. Coba lagi.',
  ],
  [/^(.+) does not offer the model (.+)\.$/, '$1 tidak punya model $2.'],
  [/^(Codex|Claude Code) failed\.(.*)$/s, '$1 gagal.$2'],
  [/^(.+) did not answer \((.+)\)\.$/, '$1 tidak menjawab ($2).'],
  [/^answers in (.+) ms$/, 'menjawab dalam $1 md'],
  [/^(\w+) is not set$/, '$1 belum diisi'],
  [
    /^doubts about news (.+), shock (.+), chart (.+)$/,
    'ragu karena berita $1, guncangan $2, grafik $3',
  ],
  [/^price alert, (.+) reached (.+)$/, 'alarm harga, $1 mencapai $2'],
  [/^risks (.+)%, above your cap$/, 'Berisiko $1%, di atas batas Anda'],
  [/^use (.+) to (.+) lots$/, 'Pakai $1 sampai $2 lot'],
  [/^The broker refused: (.+)$/, 'Pialang menolak: $1'],
  [
    /^The answer was lost\. Look at your positions first\. (.*)$/,
    'Jawabannya hilang. Periksa posisi Anda dulu. $1',
  ],
  [
    /^This risks (.+)% of the equity\. The cap is (.+)%\.$/,
    'Ini mempertaruhkan $1% ekuitas. Batasnya $2%.',
  ],
  [
    /^There are already (\d+) positions, which is the limit\.$/,
    'Sudah ada $1 posisi, yaitu batasnya.',
  ],
  [
    /^There were already (\d+) trades today, which is the limit\.$/,
    'Sudah ada $1 transaksi hari ini, yaitu batasnya.',
  ],
];

// A command of the program prints its error after one of these words.
const PREFIX = /^(broker error|error|halted|news|turmoil|llm|jev|Jev|Claude|shock): /;
const PREFIXES: Partial<Record<string, string>> = {
  'broker error': 'pialang',
  halted: 'dihentikan',
  news: 'berita',
  turmoil: 'gejolak',
  shock: 'guncangan',
  llm: 'Claude',
  jev: 'Jev',
  Jev: 'Jev',
  Claude: 'Claude',
};

/** "trend_breakout: no pattern" and "EURUSD: market closed" start with who it is about. */
const SUBJECT = /^([\w.#]+): (.+)$/s;

function translateSubject(text: string): string | null {
  const found = SUBJECT.exec(text);
  if (!found) return null;
  const [, subject, rest] = found;
  return `${SUBJECTS[subject] ?? subject}: ${translateServer(rest)}`;
}

function translatePrefix(text: string): string | null {
  const found = PREFIX.exec(text);
  if (!found) return null;
  const rest = translateServer(text.slice(found[0].length));
  const name = PREFIXES[found[1]];
  return name ? `${name}: ${rest}` : rest;
}

/** Indonesian for a server message. Unknown messages stay as they are. */
export function translateServer(text: string): string {
  const fixed = FIXED[text] ?? TEAM_FIXED[text];
  if (fixed) return fixed;
  for (const [pattern, translation] of [...TEAM_RULES, ...RULES]) {
    if (pattern.test(text)) return text.replace(pattern, translation);
  }
  return translatePrefix(text) ?? translateSubject(text) ?? text;
}
