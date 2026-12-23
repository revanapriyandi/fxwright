/** Limits of the AIs, tested ideas, other rules and currencies. */
export const LAB: Partial<Record<string, string>> = {
  'AI limits': 'Jatah AI',
  '{n} days': '{n} hari',
  '{n} hours': '{n} jam',
  '{pct} used': 'terpakai {pct}',
  'starts again {when}': 'terisi lagi {when}',
  'Runs on your own computer, without a limit.':
    'Jalan di komputer Anda sendiri, tanpa batas.',
  '{name} does not tell what is left.': '{name} tidak memberi tahu sisanya.',
  'Look there': 'Lihat di sana',
  left: 'tersisa',
  'No limit is set.': 'Tidak ada batas yang dipasang.',
  'Used up until {time}': 'Habis sampai {time}',
  'Answers now': 'Menjawab sekarang',
  'For light work': 'Untuk tugas ringan',
  'In reserve': 'Cadangan',
  'No AI can answer now, so nothing opens. Stops and loss limits go on working.':
    'Tidak ada AI yang bisa menjawab, jadi tidak ada posisi baru. Stop dan batas rugi tetap bekerja.',
  'When {name} runs out, nobody takes over.':
    'Kalau jatah {name} habis, tidak ada yang menggantikan.',
  'Signed in on this computer already: {names}.': 'Sudah masuk di komputer ini: {names}.',
  'Add a reserve': 'Tambah cadangan',
  'Use {name} as a reserve': 'Pakai {name} sebagai cadangan',
  'AIs in the order of trust': 'AI menurut urutan kepercayaan',
  'How they take turns': 'Cara mereka bergantian',
  'The first one answers. When its limit is used up, the next one steps in and gives the work back by itself. A reserve is asked at closed bars, prices the AI named, jumps and news, and not for routine looks. Each AI keeps a record of its own.':
    'Yang pertama menjawab. Kalau jatahnya habis, yang berikutnya menggantikan, lalu mengembalikan tugasnya sendiri. Cadangan ditanya saat bar tutup, harga menyentuh level yang disebut AI, harga melonjak, atau ada berita, bukan untuk tengokan rutin. Tiap AI punya catatan sendiri.',
  'Stands in: {name}': 'Pengganti: {name}',

  Ideas: 'Riset ide',
  'Testing an idea': 'Menguji sebuah ide',
  'Let the AI propose one and test it': 'Minta ide dari AI, lalu uji',
  'The AI has to say who pays for the profit, and writes the rule down before any price is looked at. Then it is tested once, with real costs. Every test counts and makes the next proof harder, so more is not better. Nothing here is traded.':
    'AI harus menyebut siapa yang membayar keuntungannya, dan menulis aturannya sebelum melihat harga. Lalu diuji sekali dengan biaya sungguhan. Setiap uji dihitung dan membuat bukti berikutnya lebih berat, jadi makin banyak belum tentu makin baik. Tidak ada yang ditradingkan di sini.',
  'The AI writes an idea down, then years of prices judge it.':
    'AI menulis idenya, lalu harga bertahun-tahun yang menilai.',
  'No idea was tested yet': 'Belum ada ide yang diuji',
  'Most ideas fail, and that is worth knowing before money is on the table.':
    'Kebanyakan ide gagal, dan lebih baik ketahuan sebelum uangnya dipertaruhkan.',
  '{n} tested, {passed} passed': '{n} diuji, {passed} lolos',
  'Test it on the days since, only once': 'Uji di hari-hari sesudahnya, hanya sekali',
  Passed: 'Lolos',
  Failed: 'Gagal',
  'Holds on new days': 'Bertahan di hari baru',
  'Does not hold': 'Tidak bertahan',
  'Before costs': 'Sebelum biaya',
  'After costs': 'Setelah biaya',
  'A coin was as good': 'Koin sama baiknya',

  'Other rules': 'Aturan lain',
  '{r} in {n} trades': '{r} dari {n} transaksi',
  'no trades': 'belum ada transaksi',
  'Pause after a trade': 'Jeda setelah transaksi',
  'Only when worth its costs': 'Hanya bila sepadan dengan biayanya',
  'Earlier part': 'Bagian awal',
  'Latest 30%': '30% terakhir',
  'A rule chosen on the earlier part has to work here too.':
    'Aturan yang dipilih dari bagian awal harus berhasil juga di sini.',
  Who: 'Siapa',
  'Other rules for the AI': 'Aturan lain untuk AI',
  'What the AI said stays the same. Only what is done with it changes, so no AI is asked again.':
    'Jawaban AI tetap sama. Hanya tindak lanjutnya yang berubah, jadi AI tidak ditanya lagi.',
  'The AI wanted to trade {n} times so far. From {needed} on, other rules can be compared.':
    'Sejauh ini AI ingin bertransaksi {n} kali. Mulai {needed}, aturan lain bisa dibandingkan.',
  'What every proposal became': 'Nasib setiap usulan',
  'Every proposal is written down and judged by later prices, whether it was traded or not.':
    'Setiap usulan dicatat dan dinilai dengan harga sesudahnya, ditradingkan atau tidak.',
  'No proposal has come to an end yet.': 'Belum ada usulan yang selesai dinilai.',
  'Positions the AI closed early': 'Posisi yang ditutup AI lebih awal',
  'Above zero, keeping them would have been better. The second figure counts only those closed within two bars, while the price had hardly moved.':
    'Di atas nol berarti lebih baik dipertahankan. Angka kedua hanya menghitung yang ditutup dalam dua bar saat harga hampir belum bergerak.',
  'Kept, they would have made {all}. Closed in haste: {noise}.':
    'Bila dipertahankan, hasilnya {all}. Yang ditutup tergesa: {noise}.',

  Currencies: 'Mata uang',
  '1 day': '1 hari',
  '1 week': '1 minggu',
  '1 month': '1 bulan',
  'How far each currency moved against all others, worked out from {n} pairs of your broker. It tells what has happened, not what comes next.':
    'Seberapa jauh tiap mata uang bergerak terhadap yang lain, dihitung dari {n} pasangan pialang Anda. Ini yang sudah terjadi, bukan yang akan datang.',
  'Your markets, last three months': 'Pasar Anda, tiga bulan terakhir',
  '{a} and {b} mostly move the same way': '{a} dan {b} biasanya searah',
  '{a} and {b} mostly move against each other': '{a} dan {b} biasanya berlawanan',
  'No two of them move closely together, so each trade is a bet of its own.':
    'Tidak ada dua yang bergerak seiring, jadi tiap transaksi adalah taruhan tersendiri.',

  Costs: 'Biaya',
  'Each trade': 'Tiap transaksi',
  'Spread, slippage and commission, as a part of what is at risk with a stop two usual bars away. A strategy has to earn more than that.':
    'Spread, slippage, dan komisi, sebagai bagian dari risiko dengan stop sejauh dua bar biasa. Strategi harus menghasilkan lebih dari itu.',
  'Night, buy': 'Menginap, beli',
  'Night, sell': 'Menginap, jual',
  'What the broker charges for each night, as a part of the same risk.':
    'Yang ditagih pialang tiap malam, sebagai bagian dari risiko yang sama.',
  'Spread now': 'Spread kini',
  'In pips.': 'Dalam pip.',
  'Smallest trade': 'Transaksi terkecil',
  'What opening and closing the smallest lot costs.':
    'Biaya membuka dan menutup lot terkecil.',
  'The spread is {n} times the usual one right now.':
    'Spread sekarang {n} kali biasanya.',
  'Your markets are bold. Measured on {timeframe} bars.':
    'Pasar Anda dicetak tebal. Diukur pada bar {timeframe}.',
  'Costs are certain, profits are not. In our tests the rules earned almost nothing before costs, so a market that costs half as much makes more of a difference than another indicator.':
    'Biaya itu pasti, untung tidak. Di uji kami, aturan hampir tidak menghasilkan apa-apa sebelum biaya. Jadi pasar yang biayanya separuh lebih berarti daripada menambah satu indikator.',

  Hours: 'Jam ramai',
  Movement: 'Gerak harga',
  'How far {symbol} moves in each hour': 'Seberapa jauh {symbol} bergerak tiap jam',
  'What part of the move the spread takes': 'Bagian gerak harga yang dimakan spread',
  'It moves most at {hours}. At {hour} the spread takes {pct} of an hour’s move.':
    'Paling ramai pada jam {hours}. Pada jam {hour}, spread memakan {pct} dari gerak sejam.',
  'Your own time, from {n} trading days.': 'Waktu setempat Anda, dari {n} hari trading.',

  'What luck can do': 'Simulasi risiko',
  'Stop after a fall of': 'Berhenti setelah turun',
  'Reaches the limit': 'Menyentuh batas',
  'Usual result': 'Hasil biasa',
  '{bad} to {good}': '{bad} sampai {good}',
  'Losses in a row': 'Rugi beruntun',
  'Breaks even at': 'Impas pada',
  'With these numbers it loses in the long run, whatever the size.':
    'Dengan angka ini hasilnya rugi dalam jangka panjang, berapa pun ukurannya.',
  '1,000 possible courses: a bad, a usual and a good one':
    '1.000 kemungkinan jalan: buruk, biasa, dan bagus',
  'After {n} trades': 'Setelah {n} transaksi',
  'Good, 1 in 10 is better': 'Bagus, 1 dari 10 lebih baik',
  Usual: 'Biasanya',
  'Bad, 1 in 10 is worse': 'Buruk, 1 dari 10 lebih buruk',

  Export: 'Ekspor',
  Guesses: 'Tebakan arah',
  'Entry, exit, size and result of everything that was closed.':
    'Harga masuk, keluar, ukuran, dan hasil semua transaksi yang sudah ditutup.',
  'What was decided at each look, and why.': 'Yang diputuskan tiap kali, dan alasannya.',
  'Every direction an AI named, and whether it was right.':
    'Semua arah yang disebut AI, dan benar tidaknya.',
  '{n} rows saved': '{n} baris disimpan',
  'There is nothing in this list yet.': 'Daftar ini masih kosong.',
  'Save {name} as CSV': 'Simpan {name} sebagai CSV',

  'Market Watch': 'Market Watch',
  Navigator: 'Navigator',
  Toolbox: 'Toolbox',
  'Only look': 'Lihat saja',
  'Take control': 'Kendalikan',
  'Full screen': 'Layar penuh',
  'Every press counts as in the program itself, SELL and BUY included. The agents notice what you trade by hand and count it in all limits.':
    'Setiap klik berlaku seperti di programnya, termasuk SELL dan BUY. Tim agen melihat transaksi manual Anda dan menghitungnya di semua batas.',
  'You only look now, so nothing can be pressed by accident.':
    'Sekarang hanya melihat, jadi tidak ada yang bisa terpencet.',
  'Install MetaTrader 5 from the website of your broker. It then appears here.':
    'Pasang MetaTrader 5 dari situs pialang Anda. Setelah itu muncul di sini.',
  'Show MetaTrader 5': 'Tampilkan MetaTrader 5',
  'It opens in its own window on the computer that runs FXWright. A web page may not use the mouse of your computer. When FXWright runs on a server, the whole program can be used right here.':
    'Terbuka di jendelanya sendiri, di komputer yang menjalankan FXWright. Halaman web tidak boleh memakai mouse komputer Anda. Bila FXWright berjalan di server, seluruh programnya bisa dipakai langsung di sini.',
};
