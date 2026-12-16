# Moneva — Keuangan Pribadi, Bendahara & UMKM

Moneva adalah satu aplikasi keuangan *all-in-one* yang ringan, estetik, dan bisa dipasang di HP maupun laptop (PWA). Ada tiga mode dalam satu aplikasi:

| Mode | Untuk siapa | Isi utama |
|---|---|---|
| **Personal** | Mahasiswa, pekerja, siapa saja | Multi-dompet, pos alokasi (uang jajan, tabungan, beli buku…), jurnal emosi, peringatan belanja impulsif/FOMO, target tabungan bergamifikasi |
| **Bendahara** | Organisasi, UKM kampus, kepanitiaan | Buku Kas Umum (BKM/BKK), iuran anggota, reimburse lewat link, link transparansi kas, RAB vs realisasi, akuntansi lengkap, draf LPJ siap cetak |
| **UMKM** | Kuliner (F&B), Retail & toko online, Jasa | Kasir cepat, stok & safety stock, kasbon, nota digital WhatsApp, target harian & titik impas, estimasi PPh final, rekomendasi *next move* |

## Fitur

**Input tanpa ribet**
- **Scan struk (OCR AI)**: foto struk → nominal, tanggal, item, pajak/servis terisi otomatis.
- **Perintah suara**: "Kemarin makan siang 35 ribu, terus isi bensin 20 ribu" → dua transaksi. Memakai pengenal suara bawaan browser + Gemini; tanpa AI tetap jalan dengan pengurai lokal.
- **Smart split bill**: per item, pajak & servis proporsional, bisa dibagi dengan instruksi teks/suara ("Andi ayam bakar, nasi berdua sama Sari"), lalu dibagikan ke grup chat dan otomatis membuat pengingat tagih di kalender.
- **Import mutasi bank / e-wallet**: CSV dibaca di perangkat; PDF e-statement atau tangkapan layar dibaca Mobi. Ada pratinjau, pilihan kategori, dan penanda duplikat.
- **Bagikan ke Moneva** (Android, setelah aplikasi dipasang): dari galeri, pilih Bagikan → Moneva; foto struk langsung dibaca, PDF/CSV masuk ke import mutasi.
- **Multi-dompet & pos alokasi**: Tunai, e-wallet, rekening, dana darurat + pos/amplop yang bisa dibuat sendiri.

**Mindful finance**
- Jurnal keuangan & emosi dengan mood, deteksi kata stres/FOMO, dan refleksi AI.
- **Peringatan impulsif** (berbasis aturan, tetap jalan tanpa AI): lonjakan belanja "keinginan", transaksi larut malam (22.00–04.00), jurnal stres yang diikuti belanja di atas biasa, pos terlampaui, porsi keinginan melewati batas.
- Daftar keinginan dengan **jeda pikir** (cooling-off) 1–30 hari.
- Target tabungan dengan cincin progres, bintang milestone, streak mingguan, level, dan konfeti.

**Bendahara**
- **Iuran kas bulanan**: daftar anggota (bisa tempel daftar nama), nominal khusus per anggota, rekap per bulan, tunggakan otomatis, dan pengingat WhatsApp berisi rinciannya.
- **Reimburse lewat link**: anggota mengisi formulir publik (`share.html#r=…`) beserta foto nota tanpa akun; bendahara menyetujui/menolak, lalu pengeluaran tercatat otomatis di BKU lengkap dengan foto nota.
- **Link transparansi kas** (`share.html#t=…`): halaman baca-saja berisi saldo, pemasukan, pengeluaran per akun & bidang, dan daftar transaksi. Link bisa diganti atau dimatikan kapan saja.

**UMKM**
- **Stok & safety stock**: stok berkurang otomatis dari Kasir Cepat, peringatan saat stok menyentuh batas aman (dengan saran dari rata-rata penjualan), restock sekaligus mencatat pembelian.
- **Kasbon pelanggan**: pilih "Kasbon (bayar nanti)" di kasir; penjualan masuk dompet *Piutang Kasbon*, pelunasan bisa dicicil, jatuh tempo & pengingat WhatsApp.
- **Nota digital**: gambar nota dengan logo usaha, siap dibagikan atau dikirim lewat WhatsApp.
- **Target hari ini & titik impas**: dari biaya tetap dan margin kontribusi, "perlu jual N porsi lagi".
- **Estimasi PPh final UMKM 0,5%** sesuai PP 55/2022 jo. PP 20/2026 (Rp500 juta pertama bebas untuk orang pribadi, batas Rp4,8 miliar). Perkiraan, bukan nasihat pajak.

**Rekap mingguan Mobi**: gambar bergaya *story* 1080×1920 berisi ringkasan 7 hari terakhir, siap dibagikan.

**Kalender finansial**: tagihan, cicilan, utang, piutang (berulang mingguan/bulanan/tahunan), tombol bayar yang langsung mencatat transaksi, dan notifikasi H-n.

**Dashboard interaktif** bergaya laporan premium: chip filter bulan/dompet/sesi/channel/bidang, kartu KPI berilustrasi, grafik garis, donat, batang, kolom; semua responsif dengan tooltip. Tema **terang/gelap** dan bahasa **Indonesia/English** bisa dipilih kapan saja.

**Sampul persona**: setelah memilih mode, sampul berganti ilustrasi vektor buatan Moneva (js/scenes.js) sesuai peran: meja jurnal keuangan (Personal), gedung organisasi dengan papan nama organisasi pengguna (Bendahara), dan satu toko sesuai bidang UMKM (warung makan, toko kelontong, laundry) dengan papan nama usaha pengguna. Mode gelap otomatis berganti malam: bulan, bintang, dan lampu menyala.

**Akuntansi (Bendahara & UMKM)**: cukup isi jurnal umum. Transaksi kas (manual, scan, suara, kasir) otomatis menjadi jurnal, lalu Moneva menyusun buku besar, neraca saldo, jurnal penyesuaian (template + manual), neraca saldo setelah penyesuaian, neraca lajur 10 kolom, laporan keuangan, jurnal penutup, dan neraca saldo setelah penutupan. Format laporan dipilih per buku: **Umum** (laba rugi, perubahan modal, neraca, arus kas) atau **Nirlaba ISAK 35** (penghasilan komprehensif, perubahan aset neto, posisi keuangan, arus kas).

**Aesthetic Auto-Spreadsheet**: satu klik menghasilkan file **Excel (.xlsx)** berwarna senada, **berumus dinamis** (SUMIFS, saldo berjalan, persentase) dan **grafik asli Excel**:
- Personal: Ringkasan, Transaksi, Per Kategori, Pos Alokasi, Target Tabungan
- Bendahara: Ringkasan, Buku Kas Umum, Per Kategori, Realisasi Anggaran, Draf LPJ (dengan lembar tanda tangan)
- UMKM: Ringkasan, Transaksi, Per Kategori, Penjualan per item (HPP & laba), Analisis Produk, Laba Rugi
- Bendahara & UMKM juga mendapat siklus akuntansi berumus: Jurnal Umum, Buku Besar, Neraca Saldo, Jurnal Penyesuaian, Neraca Lajur, Laporan Keuangan, Jurnal Penutup, NS Setelah Penutupan. Ubah angka di jurnal, neraca saldo sampai laporan keuangan ikut berubah.

**Mobi (asisten AI)**: maskot meerkat Moneva. Tanya jawab berdasarkan ringkasan data (bukan data mentah), evaluasi bulanan, narasi LPJ, dan *next move* bisnis.

## Arsitektur

```
Browser (PWA, tanpa proses build)          Supabase
┌───────────────────────────────┐         ┌─────────────────────────────────┐
│ index.html + js/ (ES modules) │ ──────▶ │ Auth (email & kata sandi)       │
│ • cache memori + IndexedDB    │         │ Postgres + Row Level Security   │
│ • grafik SVG & penulis .xlsx  │         │ Storage: bucket "receipts"      │
│   buatan sendiri (0 dependensi)│ ──────▶ │ Edge Function "moneva-ai" ──────┼──▶ Google Gemini
└───────────────────────────────┘         └─────────────────────────────────┘
```

- **Mode lokal** (tanpa akun): data tersimpan di perangkat (IndexedDB), bisa dicadangkan/dipulihkan sebagai JSON, dan dipindahkan ke akun kapan saja. AI bisa dipakai dengan API key Gemini pribadi yang disimpan di perangkat.
- **Mode cloud**: data tersinkron antarperangkat, bisa dibagikan ke anggota tim (peran *editor* / *lihat saja*), dan AI berjalan lewat Edge Function sehingga API key aman di server.

## Struktur folder

```
index.html, manifest.webmanifest, sw.js   aplikasi & PWA
css/app.css                                tema (light/dark), komponen
js/app.js                                  router, kerangka, notifikasi
js/db.js, js/schema.js                     lapisan data lokal + Supabase
js/analytics.js                            agregat, deteksi impulsif, next move
js/charts.js, js/covers.js, js/icons.js    grafik SVG, ilustrasi sampul, ikon
js/xlsx.js, js/export.js, js/export-acc.js penulis Excel + isi laporan per mode + lembar akuntansi
js/accounting.js                           mesin siklus akuntansi (jurnal → laporan → penutupan)
js/biz.js                                  logika stok, kasbon, iuran, titik impas, estimasi pajak
js/nota.js, js/story.js                    nota digital & rekap mingguan (gambar)
js/export-extra.js                         lembar Excel iuran, reimburse, stok, kasbon, pajak
share.html, js/share.js                    halaman publik: transparansi kas & formulir reimburse
assets/brand                               logo & maskot Mobi
js/scenes.js                               ilustrasi sampul (vektor, siang/malam)
js/ai.js, js/ai-prompts.js                 klien AI & prompt Gemini
js/i18n.js, js/lang-en.js                  bahasa Indonesia / Inggris
js/views/*                                 halaman
supabase/migrations/*.sql                  skema, RLS, storage (dibuat dari js/schema.js)
supabase/functions/moneva-ai               Edge Function Gemini
scripts/                                   gen-sql, sync-prompts, cek terjemahan
```

## Menjalankan secara lokal

```bash
python3 -m http.server 5173
# buka http://localhost:5173
```

Tidak ada `npm install` dan tidak ada proses build. Pilih **Isi dengan data contoh** saat onboarding untuk melihat dashboard terisi.

## Menyiapkan Supabase

1. Buat proyek di [supabase.com](https://supabase.com) (paket gratis cukup).
2. Jalankan berurutan di **SQL Editor** (atau `supabase db push`): `20261214000000_moneva_init.sql`, `20261214120000_moneva_accounting.sql`, `20261216000000_moneva_features.sql`. File ketiga menambah tabel iuran, reimburse, kasbon, link publik, kolom stok, bucket `reimburse`, dan fungsi publik untuk halaman `share.html`.
3. Deploy Edge Function: `supabase functions deploy moneva-ai` (atau buat fungsi bernama `moneva-ai` di dashboard dengan isi folder `supabase/functions/moneva-ai`).
4. Buat API key Gemini di [Google AI Studio](https://aistudio.google.com/apikey), lalu simpan sebagai secret: **Edge Functions → Secrets → `GEMINI_API_KEY`**. Opsional: `GEMINI_MODEL` (default `gemini-3.6-flash,gemini-3.5-flash-lite`).
5. **Authentication → URL Configuration**: isi *Site URL* dengan alamat GitHub Pages aplikasi (mis. `https://monevafinance.github.io/Moneva-Finance/`).
6. Isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di `js/config.js` (Project Settings → API), atau tempel langsung di **Pengaturan → Akun & sinkron cloud** dalam aplikasi.

> Anon key memang aman berada di frontend karena semua tabel dilindungi Row Level Security: setiap pengguna hanya bisa membaca/menulis buku miliknya atau buku tempat ia diundang.

## Deploy ke GitHub Pages

Repository → **Settings → Pages** → *Build and deployment* → Source: **Deploy from a branch**, branch **main**, folder **/ (root)** → Save. Setelah beberapa menit aplikasi tersedia di `https://monevafinance.github.io/Moneva-Finance/`. (Ikon PNG sudah disertakan; bila `assets/icons/icon.svg` diubah, buat ulang dengan `node scripts/make-icons.mjs`.)

## Pemeliharaan

```bash
node scripts/gen-sql.mjs        # setelah mengubah js/schema.js
node scripts/sync-prompts.mjs   # setelah mengubah js/ai-prompts.js
node scripts/extract-keys.mjs   # cek teks yang belum diterjemahkan ke Inggris
```

## Catatan & batasan

- Notifikasi pengingat muncul saat aplikasi dibuka atau berjalan sebagai aplikasi terpasang. Push notification saat aplikasi benar-benar tertutup membutuhkan server push terjadwal (belum termasuk).
- Pengenalan suara memakai Web Speech API (Chrome/Edge/Safari). Di browser tanpa dukungan, rekaman audio dikirim ke Gemini (butuh AI aktif), atau gunakan kolom ketik.
- AI bisa keliru; hasil scan & suara selalu ditampilkan untuk diperiksa sebelum disimpan. Asisten bukan penasihat investasi berlisensi.
- Sinkronisasi Google Sheets langsung belum tersedia; unggah file .xlsx ke Google Drive lalu buka dengan Google Spreadsheet.
