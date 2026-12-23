import { SHARED } from './shared';

/** Strategies, as they appear in front of a reason. */
export const SUBJECTS: Partial<Record<string, string>> = {
  ai_agent: 'AI',
  ai_forecast: SHARED['AI forecast'],
  trend_breakout: SHARED['Trend breakout'],
  session_breakout: SHARED['Session breakout'],
  mean_reversion: SHARED['Return to average'],
};

/** Server messages without numbers in them. */
export const FIXED: Partial<Record<string, string>> = {
  'The bot is switched off. Start it first: it watches the loss limits.':
    'AI sedang mati. Nyalakan dulu, supaya batas rugi terjaga.',
  'Acting alone with real money still needs your yes.':
    'Bertindak sendiri dengan uang asli masih perlu persetujuan Anda.',
  'Its latest trades lost clearly, so it asks before every trade.':
    'Transaksi terakhirnya jelas merugi, jadi AI bertanya dulu sebelum setiap transaksi.',
  'No market fits: even the smallest trade would risk more than you can bear to lose. Allow a larger loss, use a larger account, or practise with generated prices.':
    'Tidak ada pasar yang cocok: transaksi terkecil pun berisiko melebihi rugi yang sanggup Anda tanggung. Naikkan batas rugi, pakai akun lebih besar, atau latihan dengan harga buatan.',
  'Use letters, digits, spaces and hyphens for the name.':
    'Pakai huruf, angka, spasi, dan tanda hubung untuk nama.',
  'Close the open trades first. Nobody would watch them any more.':
    'Tutup dulu transaksi yang terbuka. Setelah ini tidak ada yang menjaganya.',
  'Stop the bot first.': 'Matikan AI dulu.',
  'Choose what to delete.': 'Pilih yang mau dihapus.',
  'Wait until the running test has finished.': 'Tunggu sampai uji yang berjalan selesai.',
  'The file window is already open. Look behind this one.':
    'Jendela pilih berkas sudah terbuka. Lihat di balik jendela ini.',
  'This computer cannot show a file window. Type the path instead.':
    'Komputer ini tidak bisa menampilkan jendela berkas. Ketik lokasinya.',
  'The file window opens on the computer that runs FXWright, not here.':
    'Jendela berkas hanya terbuka di komputer yang menjalankan FXWright, bukan di sini.',
  'the target must be at least half as far as the stop':
    'target minimal setengah jarak stop',
  'a stop may only move closer to the price, never further away':
    'stop hanya boleh digeser mendekati harga, tidak menjauh',
  'the answer came too late': 'jawabannya terlambat',
  'The first choice is back.': 'Pilihan pertama sudah kembali.',
  'It is asked for what matters only.': 'Ia hanya ditanya untuk hal penting.',
  'The AI declined to propose an idea.': 'AI menolak mengusulkan ide.',
  'Codex does not tell how much is left. Sign in to it again.':
    'Codex tidak memberi tahu sisanya. Masuk lagi ke Codex.',
  'waits for your yes': 'menunggu persetujuan Anda',
  'it may only look': 'AI hanya boleh melihat',
  // Decisions
  'no pattern': 'tidak ada pola',
  'not enough history': 'riwayat harga belum cukup',
  'last bar is stale': 'bar terakhir sudah basi',
  'stop or target too close': 'stop atau target terlalu dekat',
  'edge not proven, only written down': 'belum terbukti, hanya dicatat',
  'the AI named no target, or no chance to reach it':
    'AI tidak menyebut target atau peluang mencapainya',
  'no choice of parameters made money in the past':
    'tidak ada pilihan pengaturan yang untung di masa lalu',
  'the open positions leave no room for more risk':
    'posisi yang terbuka tidak menyisakan ruang untuk risiko baru',
  'suspended after poor live results': 'dijeda karena hasil nyatanya buruk',
  'strategies disagree': 'strategi tidak sepakat',
  clear: 'aman',
  'calendar unavailable': 'kalender tidak tersedia',
  'VIX unavailable': 'VIX tidak tersedia',
  'no opinion': 'tidak berpendapat',
  unavailable: 'tidak tersedia',
  'too close to the weekend': 'terlalu dekat akhir pekan',
  'daily trade limit reached': 'batas transaksi harian tercapai',
  'margin use limit reached': 'batas pemakaian margin tercapai',
  'an earlier order is still unresolved': 'order sebelumnya belum jelas',
  'stopped by the owner': 'dihentikan oleh Anda',
  'market closed, server clock not checked': 'pasar tutup, jam server belum diperiksa',

  // Problems
  'This practice account has already been used.':
    'Akun latihan ini sudah pernah dipakai.',
  'The bot is already running.': 'AI sudah menyala.',
  'This is already running.': 'Ini sedang berjalan.',
  'No answer in time.': 'Tidak ada jawaban sampai batas waktu.',
  'It failed without a message.': 'Gagal tanpa keterangan.',
  'Some values need attention.': 'Ada isian yang perlu diperbaiki.',
  'Stop the bot before switching to another kind of account.':
    'Matikan AI dulu sebelum pindah ke jenis akun lain.',
  'Save the Telegram token and chat ID first.': 'Simpan token dan chat ID Telegram dulu.',
  'Wrong password.': 'Kata sandi salah.',
  'Log in first.': 'Masuk dulu.',
  'Practice mode needs the same timeframe for every market.':
    'Mode latihan perlu panjang bar yang sama untuk semua pasar.',
  'The MetaTrader5 package is missing. Run `fxwright add mt5` with Windows Python (on Linux: Windows Python inside Wine).':
    'Paket MetaTrader5 belum terpasang. Jalankan `fxwright add mt5` dengan Python untuk Windows.',
  'MT5 login needs FXWRIGHT_MT5_PASSWORD and broker.server.':
    'Untuk masuk sendiri, isi nama server dan kata sandi trading.',
  'The MT5 terminal is logged in to a different account than configured.':
    'MetaTrader 5 sedang masuk ke akun lain, bukan akun yang Anda atur.',

  // MetaTrader 5, the test order and extra packages
  'algorithmic trading is switched off in MetaTrader 5':
    'Algo Trading masih mati di MetaTrader 5',
  'stop and target are stored at the broker': 'stop dan target tersimpan di pialang',
  'market closed, no order sent': 'pasar tutup, tidak ada order yang dikirim',
  'closed, the result is not in the history yet':
    'sudah ditutup, hasilnya belum tercatat di riwayat',
  'A test order is only allowed in a demo account.':
    'Order percobaan hanya boleh di akun demo.',
  'MetaTrader 5 can only be reached from Windows.':
    'MetaTrader 5 hanya bisa dihubungi dari Windows.',
  'the package is missing, run `fxwright add claude`':
    'paketnya belum terpasang, pasang di Pengaturan bagian AI',

  // The agent, Claude and orders by hand
  'The AI declined to answer this.': 'AI menolak menjawab ini.',
  'Choose a model first, in the settings under AI.':
    'Pilih modelnya dulu, di Pengaturan bagian AI.',
  'Connect an AI first, in the settings under AI.':
    'Sambungkan AI dulu, di Pengaturan bagian AI.',
  'No AI can answer right now. All of them are resting or out of reach.':
    'Belum ada AI yang bisa menjawab. Semuanya sedang istirahat atau tidak terjangkau.',
  'Sign in to Codex again.': 'Masuk lagi ke Codex.',
  'the same model of the same account is listed twice':
    'Model yang sama dari akun yang sama tercantum dua kali',
  'Install Codex and sign in to it first.': 'Pasang Codex dan masuk dulu di sana.',
  'Codex did not answer in time.': 'Codex tidak menjawab tepat waktu.',
  'The owner lets the agent look, but not act.':
    'Izinnya hanya melihat, bukan bertindak.',
  'use https, or http for a server on this computer':
    'Pakai https, atau http untuk server di komputer ini',
  'Nobody signed in within five minutes.': 'Tidak ada yang masuk dalam lima menit.',
  'One more package is needed to ask Claude.':
    'Perlu satu paket lagi untuk memakai Claude.',
  'Only the owner can change this, on the settings page.':
    'Hanya Anda yang bisa mengubah ini, di halaman pengaturan.',
  'Install Claude Code and sign in there first, or save an API key.':
    'Pasang Claude Code dan masuk dulu di sana, atau simpan kunci API.',
  'Sign in to Claude Code again.': 'Masuk lagi ke Claude Code.',
  'Claude Code did not answer in time.': 'Claude Code tidak menjawab tepat waktu.',
  'The agent is still working on the last task.':
    'Agent masih mengerjakan tugas terakhir.',
  'The agent needed too many steps. Ask for something smaller.':
    'Agent butuh terlalu banyak langkah. Beri tugas yang lebih kecil.',
  'The market is closed.': 'Pasar sedang tutup.',
  'The open account is not of the kind chosen in the settings.':
    'Akun yang terbuka bukan jenis yang dipilih di pengaturan.',
  'The sign-in tool did not arrive intact. Try again.':
    'Alat masuknya tidak terunduh utuh. Coba lagi.',
  'The sign-in was not completed.': 'Proses masuk belum selesai.',
  'There is no such setting.': 'Pengaturan itu tidak ada.',
  'There is no text to sum up.': 'Tidak ada teks untuk diringkas.',
  'This needs MetaTrader 5. Practice trades belong to the bot.':
    'Ini perlu MetaTrader 5. Di mode latihan, transaksi hanya milik AI.',
  'This position is already closed.': 'Posisi ini sudah ditutup.',
  'Trading is halted. Only the owner can resume it.':
    'Trading sedang dihentikan. Hanya Anda yang bisa melanjutkannya.',
  'The loss limit of today is reached.': 'Batas rugi hari ini sudah tercapai.',
  'cancel_above must not be below shrink_above':
    'Batas pembatalan tidak boleh di bawah batas setengah ukuran',
  'use at least 5 minutes, because every look costs money':
    'Pakai minimal 5 menit, karena setiap kali bekerja ada biayanya',
  'this article is no longer in the list': 'Artikel ini sudah tidak ada di daftar',
  'a price is required': 'Harga wajib diisi',
  'a stop loss is required': 'Stop loss wajib diisi',
  'the stop is on the wrong side of the price': 'Stop berada di sisi harga yang salah',
  'the target is on the wrong side of the price':
    'Target berada di sisi harga yang salah',
  'this market has no price right now': 'Pasar ini belum punya harga saat ini',
  'write something first': 'Tulis sesuatu dulu',
  'choose a market, a direction and a kind of order':
    'Pilih pasar, arah, dan jenis order',
  'no answer, check the key and your connection':
    'tidak menjawab, periksa kunci dan koneksi Anda',
  'the usual look': 'jadwal rutin',

  // Fields
  'use at least 12 characters': 'Pakai minimal 12 karakter',
  'the login is a number': 'Nomor akun hanya berisi angka',
  'must be a single line': 'Harus satu baris',
  'must be a number': 'Isi dengan angka',
  'max_risk_per_trade_pct must not be below risk_per_trade_pct':
    'Risiko tertinggi tidak boleh di bawah risiko per transaksi',
  'max_daily_loss_pct must not be below risk_per_trade_pct':
    'Batas rugi harian tidak boleh di bawah risiko per transaksi',
  'each symbol may appear only once in markets':
    'Setiap simbol hanya boleh muncul sekali',
  'No sign-in is waiting. Start it again.':
    'Tidak ada proses masuk yang menunggu. Mulai lagi.',
  'enter the code from the sign-in page': 'masukkan kode dari halaman masuk',
  'Nobody signed in in time.': 'Tidak ada yang masuk sampai batas waktu.',
  'MetaTrader 5 lets robots trade': 'MetaTrader 5 mengizinkan robot trading',
  'no positions opened by hand': 'tidak ada posisi yang dibuka manual',
  'the calendar of events is loaded': 'jadwal berita ekonomi sudah dimuat',
  'the calendar of events does not answer right now':
    'jadwal berita ekonomi sedang tidak menjawab',
  'no source of headlines answers right now': 'sumber berita sedang tidak menjawab',
  'the AI declined to answer': 'AI menolak menjawab',
};
