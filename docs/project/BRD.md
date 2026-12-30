<!-- docs/project/BRD.md — Business Requirements Document for AssetRadar (Indonesian). -->

# BRD — Business Requirements Document (AssetRadar)

| Versi | Tanggal (WIB) | Ringkasan | Oleh |
| :--- | :--- | :--- | :--- |
| 1.0 | 2026-12-30 23:05:00 WIB | Versi awal BRD berdasarkan spesifikasi, keputusan pemilik, dan kondisi produksi per 30 Des 2026. | Antigravity (executor) |

## 1. Latar Belakang
Pemilik (Dilan, pengguna pribadi di Indonesia, bukan programmer) membutuhkan satu aplikasi web pribadi untuk memantau pasar modal Indonesia dan global, aset kripto, komoditas, kurs, makro ekonomi Indonesia, hingga harga bahan pokok pasar tradisional dalam satu tempat — dengan bahasa yang mudah dipahami, dapat dibuka di PC dan HP, serta jujur tentang keterbatasan data (sumber: `CLAUDE.md`, `docs/AssetRadar_SPEC.md`, `docs/BLUEPRINT.md`).

Aplikasi awalnya dimulai di Google AI Studio (mode Build), lalu dikembangkan secara bertahap di repositori privat `Wafflesgh/AssetRadar` (sumber: `CLAUDE.md`, commit `599d500`).

## 2. Tujuan Pemilik
1. **Satu radar harian:** Memantau 163+ aset inti (saham BEI/AS/global, kripto, emas/komoditas, indeks, kurs) plus 962 emiten BEI dengan grafik bergaya TradingView dan berita live.
2. **Catatan investasi pribadi yang rapi:** Mencatat transaksi portofolio, dividen, jurnal keputusan, target tabungan, laporan tahunan, serta menyinkronkannya antar perangkat pribadi (PC & HP) secara aman.
3. **Alat belajar & riset yang jujur:** Menyediakan profil risiko edukatif, analisis bukti teknikal/fundamental, simulasi Monte Carlo/DCA/paper trading, serta pelacakan akurasi sinyal di dunia nyata (*forward test* dan *trace*) agar pemilik bisa menilai sendiri apakah metode statistik benar-benar bekerja.
4. **Konteks ekonomi sehari-hari Indonesia:** Menghubungkan data makro Indonesia (BI-Rate, inflasi BPS, dana asing SEKI, SBN Ritel) dengan harga pangan pasar tradisional (*Kitchen Radar*).
5. **Biaya sangat hemat:** Tetap di bawah target **Rp50.000/bulan** (maksimal memanfaatkan kuota gratis) dan tidak pernah membengkak tanpa kendali.

## 3. Pengguna & Perangkat
- **Pengguna utama:** 1 orang pemilik (Dilan, Indonesia).
- **Perangkat:** 1–2 perangkat pribadi — komputer/laptop (layar 1440 px hingga 4K) dan HP (layar mulai 375 px, dipasang sebagai PWA).
- **Pengunjung publik:** Karena URL Cloud Run bersifat publik, halaman data pasar dapat dibuka siapa saja, tetapi **data pribadi pemilik** (watchlist tersinkron, portofolio, jurnal, alert, target) terlindungi oleh login passphrase (`SYNC_PASSPHRASE`) dan tidak pernah dibocorkan ke pengunjung tanpa login (sumber: `CLAUDE.md`, commit `119eb04`).

## 4. Aturan Bisnis Wajib
1. **Informasi & edukasi saja, bukan saran investasi:** Sentimen berita, proyeksi rentang harga, simulasi Monte Carlo, dan profil risiko adalah informasi/edukasi, bukan ajakan beli/jual. Disclaimer wajib tampil di footer, Profil Risiko, Sentimen, Proyeksi, Monte Carlo, dan AI Advisor (sumber: `CLAUDE.md`).
2. **Pengecualian terbatas AI Advisor:** Sesuai keputusan pemilik 19 Okt 2026, AI Advisor (`#/advisor`) boleh menampilkan label *"favorable"* hanya bila strategi terbukti di uji *out-of-sample* (hit rate > base rate, ≥30 sinyal, return > rata-rata), selalu menampilkan angka pembanding dan disclaimer (sumber: `CLAUDE.md`).
3. **Dilarang angka contoh/dummy sebagai harga:** Jika sumber gagal, tampilkan *"Data tidak tersedia"* + tombol *"Coba lagi"*. Data yang hilang tidak boleh ditebak atau diganti angka 0 (sumber: `CLAUDE.md`, `AGENTS.md`).
4. **Kalkulator ukuran posisi dilarang dibuat ulang:** Dihapus atas permintaan pemilik 20 Okt 2026 (sumber: `CLAUDE.md`, `AGENTS.md`).
5. **Simulasi Monte Carlo tanpa tren masa lalu:** Rata-rata return masa lalu dinolkan agar tidak terbaca sebagai janji untung (keputusan 15 Nov 2026, sumber: `CLAUDE.md`).
6. **Sumber data gratis & resmi:** Hanya menggunakan API/feed publik gratis (atau kunci gratis seperti BPS/Finnhub). Grafik TradingView hanya lewat widget resmi dengan atribusi terlihat; tidak melakukan scraping terlarang pada TradingView atau Logam Mulia/Pegadaian (sumber: `CLAUDE.md`).
7. **Anggaran & batas biaya:** Target biaya operasional **< Rp50.000/bulan** (ideal **Rp0** di dalam Google Cloud *Always Free Tier*), dengan batas pengaman keras (*spend cap* / batas atas historis) **Rp100.000** dan pengaman `max-instances=1`, `min-instances=0`, *request-based billing* (sumber: `docs/plans/ROADMAP.md`, `docs/CLOUD_RUN_FREE_TIER.md`, `CLAUDE.md`).
8. **Dua bahasa (EN/ID):** Inggris sebagai bahasa sumber, Indonesia sebagai terjemahan; semua teks UI wajib lewat `src/i18n/` (`en.ts` dan `id.ts` paritas 0 teks tak diterjemahkan). Judul berita tetap dalam bahasa asli artikelnya (sumber: `CLAUDE.md`, commit `e8cb001`).

## 5. Kriteria Keberhasilan
- Aplikasi live stabil di Cloud Run (`GET /api/health` → `ok: true`, `host: "cloudRun"`), database Firestore aktif (`database: "firestore"`), dan jadwal `assetradar-tick` berjalan tanpa macet.
- Seluruh pemeriksaan kualitas (`npm run lint`, `npm test`, `npm run build`, `node scripts/check-i18n.mjs = 0`) wajib lulus otomatis di `Dockerfile` sebelum revisi baru aktif (commit `07e2056`, `aa4ab7e`).
- Tampilan nyaman di HP 375 px tanpa scroll samping, PC 1440 px, mode terang & gelap, serta hemat kuota baterai/CPU saat tab diam (*idle*).
- Tagihan nyata bulanan tetap di dalam target anggaran (< Rp50.000/bulan; ideal Rp0).

## 6. Batasan (Constraints)
- Dikelola satu pemilik non-programmer dengan bantuan agen AI (Claude sebagai lead/reviewer, Codex/Antigravity sebagai executor).
- Tidak ada tim operasional 24/7; infrastruktur harus sederhana (1 container Cloud Run, 1 database Firestore `(default)`, 1 job Cloud Scheduler, tanpa Redis/Cloud SQL/GPU).
- Beberapa data tidak tersedia gratis secara real-time (mis. harga per detik saham BEI, imbal hasil SBN 10 tahun harian, harga buyback Antam resmi, CPO/batu bara live, tanggal rilis laporan keuangan historis emiten BEI).

## 7. Di Luar Cakupan (Out of Scope)
- Eksekusi transaksi nyata ke sekuritas atau bursa kripto (tidak ada order/akun trading nyata; Binance hanya data pasar publik).
- Penghitungan pajak resmi atau konsultasi keuangan/pajak personal.
- Multi-user / SaaS komersial, pendaftaran pengguna publik, atau sistem pembayaran.
- Layanan cloud berbayar berat (`min-instances > 0`, Cloud SQL, Memorystore/Redis, GPU, Cloud CDN) (sumber: `docs/plans/DECISIONS.md`).

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan BRD v1.0 dari spesifikasi, keputusan pemilik, dan aturan proyek (sumber: `CLAUDE.md`, `AGENTS.md`, `docs/plans/ROADMAP.md`, `docs/plans/DECISIONS.md`, `docs/CLOUD_RUN_FREE_TIER.md`). | Antigravity (executor) |
