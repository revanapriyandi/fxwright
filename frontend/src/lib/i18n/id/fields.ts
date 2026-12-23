export const FIELDS = {
  'Saved. Type to replace it.': 'Tersimpan. Ketik untuk mengganti.',
  'Will be removed when you save.': 'Dihapus saat Anda menyimpan.',
  'Remove the saved value': 'Hapus nilai tersimpan',

  // Risk
  'Risk per trade': 'Risiko per transaksi',
  'How much of your equity one losing trade may cost.':
    'Seberapa besar bagian ekuitas yang boleh hilang dalam satu transaksi rugi.',
  'Most risk when the minimum lot forces it':
    'Risiko tertinggi bila terpaksa lot minimum',
  'Small accounts cannot always hit the target. Above this number the AI skips the trade.':
    'Akun kecil tidak selalu bisa tepat sasaran. Di atas angka ini AI melewatkan transaksi.',
  'Daily loss limit': 'Batas rugi harian',
  'Reaching it closes positions and ends trading for the day.':
    'Bila tercapai, posisi ditutup dan trading hari itu selesai.',
  'Limit below the highest equity': 'Batas turun dari ekuitas tertinggi',
  'Reaching it stops the AI until you allow it to continue.':
    'Bila tercapai, AI berhenti sampai Anda mengizinkannya lanjut.',
  'Stop below this equity': 'Berhenti di bawah ekuitas ini',
  'In the currency of your account. 0 turns this extra floor off.':
    'Dalam mata uang akun Anda. 0 berarti tanpa batas tambahan ini.',
  'Open positions at once': 'Posisi terbuka bersamaan',
  'Trades per day': 'Transaksi per hari',
  'Losing trades per day': 'Transaksi rugi per hari',
  'Most margin in use': 'Pemakaian margin tertinggi',
  'Close positions before the weekend': 'Tutup posisi sebelum akhir pekan',
  'Prices can jump while the market is closed, right past a stop loss.':
    'Harga bisa melompat saat pasar tutup, sampai melewati stop loss.',
  'Your time zone': 'Zona waktu Anda',
  'Decides when a new trading day starts.': 'Menentukan kapan hari trading baru dimulai.',

  // Costs
  'Commission per lot': 'Komisi per lot',
  'For opening and closing together, in the currency of your account.':
    'Untuk buka dan tutup sekaligus, dalam mata uang akun Anda.',
  Slippage: 'Selisih harga eksekusi',
  'How much worse than expected an order is filled. 10 ticks are 1 pip.':
    'Seberapa buruk harga eksekusi dibanding harapan. 10 tick sama dengan 1 pip.',
  'Smallest spread': 'Spread terkecil',
  'Old prices often lack the spread. This much is charged at least.':
    'Harga lama sering tidak mencatat spread. Minimal sebesar ini yang dihitung.',
  'Swap per lot and night': 'Swap per lot per malam',

  // Learning
  'Years of history': 'Tahun riwayat harga',
  'More years give a harder exam and take longer to learn.':
    'Makin banyak tahun, ujiannya makin berat dan belajarnya makin lama.',
  'Learn again every': 'Belajar ulang setiap',
  'Fewest test trades': 'Transaksi uji paling sedikit',
  'Lowest profit factor': 'Faktor untung terendah',
  'Certainty that it is not luck': 'Keyakinan bahwa ini bukan keberuntungan',
  'Highest chance of a loss': 'Peluang rugi tertinggi',
  'Test periods': 'Jumlah periode uji',
  'Each period is traded by a model that has never seen it.':
    'Setiap periode diuji oleh model yang belum pernah melihatnya.',

  // News, world, second opinion
  'Before the event': 'Sebelum peristiwa',
  'After the event': 'Sesudah peristiwa',
  'When the calendar cannot be loaded': 'Bila kalender gagal dimuat',
  'Do not trade': 'Jangan trading',
  'Trade anyway': 'Tetap trading',
  'Use world data': 'Pakai data dunia',
  'Fear index, policy uncertainty and US interest rates feed the AI model.':
    'Indeks ketakutan, ketidakpastian kebijakan, dan suku bunga AS menjadi masukan model AI.',
  'Hold back when markets panic': 'Menahan diri saat pasar panik',
  'Half size when the VIX is above': 'Setengah ukuran bila VIX di atas',
  'No trades when the VIX is above': 'Tanpa transaksi bila VIX di atas',

  Model: 'Model',

  // Units
  hours: 'jam',
  minutes: 'menit',
  seconds: 'detik',
  points: 'poin',

  // Advanced
  'Time zone of the broker': 'Zona waktu pialang',
  'Most brokers follow New York plus 7 hours. The check under Tools tests this.':
    'Kebanyakan pialang memakai New York ditambah 7 jam. Pemeriksaan di halaman Alat mengujinya.',
  'Hours added to it': 'Tambahan jam',
  'Magic number': 'Nomor magic',
  'How the AI recognises its own positions. Give each AI its own.':
    'Cara AI mengenali posisinya sendiri. Beri setiap AI nomor berbeda.',
  'Accepted price change while ordering': 'Perubahan harga yang diterima saat order',
  'Look at the market every': 'Lihat pasar setiap',
  'Restart when stuck for': 'Mulai ulang bila macet selama',
  'Hour of the daily summary': 'Jam ringkasan harian',
  'Largest spread compared with the stop': 'Spread terbesar dibanding stop',
  'Address of the news calendar': 'Alamat kalender berita',
  'Headline feeds for Claude': 'Sumber berita utama untuk Claude',
  'One RSS address per line.': 'Satu alamat RSS per baris.',
  'Longest wait for Claude': 'Tunggu Claude paling lama',
  'Losing trades per market and day': 'Transaksi rugi per pasar per hari',
  'That market then pauses until tomorrow, and the others go on.':
    'Pasar itu lalu berhenti sampai besok, yang lain tetap jalan.',
  'Rest in a market after a trade': 'Jeda di satu pasar setelah transaksi',
  'Most worth of open trades': 'Nilai transaksi terbuka paling besar',
  'In times your equity, your own positions included. A price gap can jump over any stop.':
    'Dalam kelipatan ekuitas, termasuk posisi Anda sendiri. Celah harga bisa melompati stop mana pun.',
  'Positions you open by hand': 'Posisi yang Anda buka sendiri',
  'They always use up the limits. When looked after, they also get a stop if they have none, and close with the others at a loss limit.':
    'Selalu memakai jatah batas risiko. Kalau ikut dikelola, posisi tanpa stop diberi stop, dan ikut ditutup saat batas rugi tercapai.',
  'Only count their risk': 'Hitung risikonya saja',
  'Look after them too': 'Kelola juga',
};
