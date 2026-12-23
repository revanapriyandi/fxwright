<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img alt="FXWright" src="docs/images/logo-light.svg" height="64">
  </picture>
</p>

<p align="center">
  <b>AI trading open source untuk MetaTrader 5 yang menunjukkan buktinya dan membatasi kerugian lewat kode.</b>
</p>

<p align="center">
  <a href="#kenapa-dibuat">Kenapa dibuat</a> ·
  <a href="#mulai">Mulai</a> ·
  <a href="#satu-otak">Cara memutuskan</a> ·
  <a href="#apakah-menguntungkan">Apakah menguntungkan?</a> ·
  <a href="README.md">English</a>
</p>

![Terminal trading: grafik dengan transaksi AI, peluang beli dan jual, sinyal, dan ukuran posisi](docs/images/terminal.jpg)

<sub>Akun latihan dengan harga buatan. Hasilnya tidak berkata apa-apa tentang pasar asli.</sub>

> [!WARNING]
> **Seluruh uang yang Anda tradingkan bisa hilang.** Menurut
> [ESMA](https://esma.europa.eu/press-news/esma-news/esma-agrees-prohibit-binary-options-and-restrict-CFDS-protect-retail-investors),
> 74-89% akun ritel CFD merugi. Ini perangkat lunak, bukan nasihat keuangan. Pakai akun demo.

## Kenapa dibuat

Berawal dari seharian menunggu bot forex yang tidak melakukan apa-apa, dan tidak bisa menjelaskan
sebabnya. Bot yang kami temui punya masalah yang sama:

| Masalahnya | Yang dilakukan FXWright |
|---|---|
| **Robot berbasis aturan tidak bisa berpikir.** Ia mengikuti pola sampai menabrak pengumuman suku bunga, karena tidak ada yang memberi tahu. | Model bahasa menimbang grafik, berita, kalender, dan rekam jejaknya sendiri setiap bar ditutup. |
| **Bot AI menebak.** Model yang hanya membaca harga terdengar yakin, tetapi benarnya setara lempar koin. | Ia diberi bukti: model yang dilatih dari harga pialang *Anda*, dan strategi yang diuji pada data yang belum pernah dilihatnya. |
| **Dijual lewat backtest yang indah.** Tidak ada yang bilang berapa versi yang dicoba sebelumnya. | Ujinya menghitung biaya dan mengoreksi faktor keberuntungan. Strategi yang gagal ditampilkan sebagai gagal. |
| **Satu hari buruk menghabiskan akun.** | Ukuran posisi, stop loss, rugi harian, dan penurunan dijaga kode biasa. AI tidak bisa melonggarkannya. |
| **Kotak hitam.** Ia trading atau diam, dan Anda tidak pernah tahu alasannya. | Setiap keputusan disimpan bersama alasan dan angkanya, termasuk keputusan untuk menunggu. |
| **Sulit dipasang dan terikat satu perusahaan AI.** | Penyiapan di browser menemukan MetaTrader 5 sendiri. Sebelas jenis akses AI, dan yang lain menggantikan saat satu habis. |

## Mulai

**Tanpa akun**, dengan harga buatan. Butuh Python 3.11+ di Windows atau Linux:

```shell
git clone https://github.com/revanapriyandi/fxwright && cd fxwright
pip install -e .
fxwright web
```

Browser membuka penyiapan. Pilih *Latihan dengan harga buatan*.

**Dengan MetaTrader 5** di Windows dan akun **demo**:

```shell
pip install -e ".[mt5]"
fxwright web
```

Agar menyala 24 jam di Windows atau VPS Windows, jalankan `deploy/windows/install-task.ps1`. Pasar
forex tutup dari Jumat malam sampai Minggu malam waktu New York. Selama itu ia tetap menyala dan
belajar, tetapi tidak trading.

## Yang dikerjakan sendiri

| Pekerjaan | Kapan |
|---|---|
| Mengunduh histori sampai 5 tahun, lalu terus menambah arsip | saat pertama jalan, lalu setiap hari |
| Melatih ulang dan menguji semua strategi serta model AI | tiap minggu; model baru harus menang dulu atas yang lama |
| Membaca VIX, ketidakpastian kebijakan, suku bunga AS, dan kalender berita | terus-menerus |
| Memantau harga, risiko, dan posisi | tiap 2 detik |
| Membaca berita baru | tiap 90 detik |
| Menimbang semua bukti, memutuskan, menghitung lot, memasang SL dan TP | setiap bar tutup, tiap 10 menit, dan seketika saat ada pemicu |
| Menulis pelajaran | saat kode menemukan kesalahan dalam proses keputusan |
| Menggambar prediksi dan hasil latihan | setiap bar, setiap latihan, dan setiap transaksi |
| Menyambung ulang dan mencocokkan posisi | saat ada gangguan |

Gambarnya ada di halaman Aktivitas, dan dikirim ke Telegram bila diatur.

## Satu tim

| Anggota | Tugas |
|---|---|
| **Periset** (AI) | membaca berita dan melaporkan fakta beserta sumbernya |
| **Pengambil keputusan** (AI) | menimbang semua bukti: beli, jual, tunggu, atau tutup |
| **Agen buatan Anda** (AI) | pendapat kedua yang bisa memperkecil atau membatalkan transaksi |
| **Penjaga risiko** (kode) | menjaga semua batas di **Pengaturan > Risiko** |
| **Eksekutor** (kode) | mengirim order sekali saja dan mencocokkannya dengan pialang |

Tim inilah yang membuka dan menutup posisi, tanpa klik dari Anda. Jalur lainnya hanya transaksi
manual Anda sendiri, dan tim langsung menghitungnya. Lihat mereka bekerja di **Agen > Ruang rapat**
dalam 3D: masuk ke ruangan, ikut bicara, atau tambah agen baru di kursi kosong.

Rincian: [tim agen](docs/agents.md), [dasar ilmiahnya](docs/research.md), dan
[memasang di server](docs/server.md).

Pilih AI-nya di **Pengaturan > AI**: Codex (pakai paket ChatGPT Anda), Claude, OpenRouter, Gemini,
OpenAI, DeepSeek, Grok, Mistral, Groq, Ollama (gratis, di komputer sendiri), atau server sendiri.
Beberapa bisa disambungkan sekaligus; saat satu kehabisan limit, yang lain menggantikan.

| Izin | Akun demo | Uang asli |
|---|---|---|
| Bertindak langsung | trading sendiri | trading sendiri, setelah Anda mengetik UANG ASLI sekali |
| Sarankan | menunggu klik Anda | menunggu klik Anda |
| Lihat saja | tidak trading | tidak trading |

Dengan uang asli, AI kembali bertanya dulu kalau transaksi terakhirnya jelas merugi. Aturan Anda
sendiri ditulis sebagai berkas Markdown di **Pengaturan > AI > Buku aturan** dan langsung diikuti.
Rincian: [docs/ai.md](docs/ai.md).

## Pintasan keyboard

Tekan `?` untuk melihat semuanya. Yang sering dipakai: `Ctrl K` mencari, `A` berbicara dengan AI, `B` dan `S`
menyiapkan order, `[` dan `]` mengganti panjang bar, `1` sampai `7` berpindah halaman, dan
`Shift H` rem darurat.

## Apakah menguntungkan?

**Kami tidak punya bukti bahwa ia menguntungkan, dan belum ada yang menunjukkan bahwa model bahasa
bisa konsisten mengalahkan pasar.** Pada harga asli dari dua sumber, sejauh ini belum ada strategi
bawaan yang lolos uji kami sendiri. Makalah dan angkanya ada di
[docs/ai.md](docs/ai.md#is-it-any-good-at-trading).

Justru itu tujuan proyek ini: mencari tahu secara terbuka dengan kerugian terbatas, bukan
menjanjikan. Kalau Anda menjalankannya di akun demo, hasilnya, bagus atau buruk, boleh dibagikan
lewat issue.

## Dari demo ke riil

Biarkan dulu di akun demo sampai rekam jejak AI cukup panjang, misalnya 50 transaksi, lalu lihat
rata-ratanya di panel Pengalaman. Pindah ke riil lewat **Pengaturan > Akun**. Bila Anda memilih
aturan tetap yang memutuskan, di akun riil hanya strategi yang lolos uji yang boleh trading.

## Akun kecil

Lot minimum 0,01 di EURUSD berarti sekitar USD 0,10 per pip. Dengan modal USD 50, stop 25 pip sudah
mempertaruhkan 5% modal, dan transaksi seperti itu ditolak bila melewati batas risiko.
Gunakan `configs/small-account.yaml`, akun cent, atau modal lebih besar.

## Aturan di Indonesia

Pengawasan derivatif valuta asing sudah beralih dari Bappebti ke Bank Indonesia. Pasal 33 PADG Bank
Indonesia No. 26 Tahun 2025 mewajibkan pialang memastikan robot trading (*Expert Advisor*) yang
dipakai nasabah disediakan Penasihat Derivatif yang disetujui Bank Indonesia. Bagi pialang yang
sudah berizin sebelumnya, Pasal 291 memberi batas waktu sampai 1 Oktober 2027.

Artinya, pialang berizin di Indonesia bisa menolak bot buatan sendiri di akun riil. Tanyakan ke
pialang Anda sebelum memakai akun riil. Ini bacaan kami atas
[peraturannya](https://www.bi.go.id/id/publikasi/peraturan/Pages/PADG_262025.aspx), bukan nasihat
hukum.

## Dokumentasi

Dokumentasi lengkap berbahasa Inggris: [AI](docs/ai.md), [strategi dan pengujian](docs/brain.md),
[arsitektur](docs/architecture.md), [pengoperasian](docs/operations.md), dan
[cara menambah strategi atau broker](CONTRIBUTING.md).
