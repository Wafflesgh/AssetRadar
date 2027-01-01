<!-- docs/project/CHANGELOG.md — Chronological change history of AssetRadar (newest first, grouped by month, WIB timestamps, Indonesian). -->

# Changelog — AssetRadar

Catatan seluruh perubahan proyek dari awal hingga sekarang (terbaru di atas), dikelompokkan per bulan. Stempel waktu diambil langsung dari `git log` dan dikonversi ke **WIB (UTC+7)**.


---

## Januari 2027

| Waktu (WIB) | Commit | Perubahan | Area / File | Oleh |
| :--- | :--- | :--- | :--- | :--- |
| 2027-01-01 10:10:18 WIB | (commit ini) | **Timeout halaman**: 10 menit tanpa mouse/sentuh/tombol → layar "Dijeda agar hemat", semua harga/berita berhenti (tanpa permintaan ke server), lanjut otomatis saat ada aktivitas. Sebelumnya: 30 menit lalu tetap cek tiap 5 menit. **Firebase Hosting** disiapkan (`firebase.json`: semua permintaan `assetradar.web.app` → Cloud Run `assetradar`). **Belum di-deploy.** | `src/services/idle.ts`, `marketDataService.ts`, `newsStream.ts`, `src/components/IdlePause.tsx`, `src/App.tsx`, i18n, `firebase.json`, `.firebaserc`, `firebase-public/` | Claude |

---

## Desember 2026

| Waktu (WIB) | Commit | Perubahan | Area / File | Oleh |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-30 23:44:33 WIB | `640db6c` | **Deploy Cloud Run revisi `assetradar-00004-zqv`** (live 100%, membawa fitur B1–B6, desain D1 `62145d5`, dan dokumentasi proyek `640db6c`; durasi 134 dtk, terverifikasi). | Cloud Run `assetradar`, `docs/project/DEPLOYMENT_LOG.md` | Antigravity |
| 2026-12-30 23:06:21 WIB | `62145d5` | Fitur besar B1–B6 + desain D1 (dibuat Antigravity, direview Claude): tab Laporan tahunan, Uji krisis, Target & alokasi; Reaksi laporan keuangan di Cerita Saham; "Saham saya saja" di Kalender; impor file broker CSV/XLSX; warna & kartu baru. Perbaikan review: angka Indonesia "1.500" = 1500 di impor broker; aksen mode terang digelapkan + token `--on-accent` agar teks terbaca (AA); catatan tanggal SEC di panel reaksi laporan. **Belum di-deploy.** | `src/utils/{annualReport,stressTest,earningsReaction,personalCalendar,goals,brokerImport}.ts`, `src/components/Portfolio*.tsx`, `BrokerImportDialog.tsx`, `StockStoryView.tsx`, `IdxCalendarView.tsx`, `src/utils/sync.ts`, `storage.ts`, `dataExport.ts`, `router.ts`, `src/index.css`, `index.html`, i18n | Antigravity / Claude |
| 2026-12-30 22:15:40 WIB | `60e50d5` | Mewajibkan setiap perubahan, deploy, dan error dicatat di `docs/project/`. | `CLAUDE.md`, `AGENTS.md` | Pemilik / Claude |
| 2026-12-30 21:48:06 WIB | `8ab6bb5` | Menambahkan file tugas untuk fitur besar B1–B6 dan desain tahap 1 (D1). | `docs/tasks/2026-12-30-*` | Claude |
| 2026-12-30 21:04:51 WIB | `0d7f896` | Memperbarui `CLAUDE.md` sesuai setup Cloud Run terbaru (Firestore, 7 secret, scheduler). | `CLAUDE.md` | Claude |
| 2026-12-30 21:00:40 WIB | `744a2e7` | Menambahkan hasil pemasangan Firestore Security Rules (*deny-all*) dan redeploy `assetradar-00003-w9b` ke laporan setup. | `docs/CLOUD_RUN_SETUP_REPORT.md` | Antigravity / Claude |
| 2026-12-30 20:47:37 WIB | `bce0df8` | Memperbaiki `/api/diagnostics` agar mengenali Firestore sebagai database aktif (`database`, `sync`, `push`), serta menstabilkan tes timing. | `src/utils/diagnostics.ts` (+ test), `src/utils/idxCloses.test.ts`, `docs/CLOUD_RUN_SETUP_REPORT.md` | Claude |
| 2026-12-30 20:21:47 WIB | `f9d39a2` | Menambahkan dukungan **Google Firestore** (`FirestoreStore` + chunking nilai besar) sebagai opsi database utama untuk Cloud Run. | `server/store.ts`, `server/store.test.ts` | Claude |
| 2026-12-30 20:12:03 WIB | `c52c7bb` | Menambahkan checklist dan syarat Google Cloud Always Free Tier. | `docs/CLOUD_RUN_FREE_TIER.md` | Antigravity |
| 2026-12-30 20:09:45 WIB | `279034e` | Mencatat deploy ulang Cloud Run 30 Des 2026 (`video-studio-516307`). | `CLAUDE.md` / docs | Claude |

---

## November 2026

| Waktu (WIB) | Commit | Perubahan | Area / File | Oleh |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-25 14:52:36 WIB | `521faad` | Perbaikan temuan audit #4–#7: alert server dimuat ulang tiap menit selama ada stream terbuka, halaman detail aset menampilkan "Data tidak tersedia" + Coba lagi, service worker tidak menyimpan jawaban yang butuh login (header Authorization), jadwal FOMC 2027. | `server.ts`, `src/App.tsx`, `src/components/AssetDetailView.tsx`, `public/sw.js`, `src/ai/events.ts` | Claude |
| 2026-11-25 14:50:30 WIB | `119eb04` | Perbaikan temuan audit #1–#3: tab yang diam 30 menit hanya memanggil server tiap 5 menit (bukan 10 detik), langkah `idxTrace` memakai sepertiga (bukan separuh) waktu tick sehingga pindaian malam tetap jalan, `/api/brief` tanpa login tidak lagi menampilkan rekap watchlist & tanda `★`. Juga menyimpan desain & audit Antigravity. | `server.ts`, `src/services/marketDataService.ts`, `src/services/idle.ts`, `docs/antigravity/` | Claude |
| 2026-11-19 13:14:15 WIB | `08fd009` | Memotong anggaran waktu tick tiap jam menjadi 120 detik agar tetap di bawah spend cap Cloud Run. | `server.ts`, `CLAUDE.md` | Claude |
| 2026-11-18 14:04:33 WIB | `de2ddcb` | Mencatat daftar ide fitur besar dari Claude dan tugas ide Codex. | `docs/plans/`, `docs/tasks/` | Claude |
| 2026-11-18 13:55:05 WIB | `10792cc` | Menambahkan harga sekitar tanggal ex-dividend di Cerita Saham (**G4**). | `StockStoryView.tsx`, `dividendYield.ts` | Codex / Claude |
| 2026-11-18 12:41:29 WIB | `08196e4` | Episode drawdown di Cerita Saham (**G1**), konteks volume saham IDX (**G2**), mata uang kartu biaya (**G3**). | `StockStoryView.tsx`, `PortfolioCosts.tsx`, IDX | Codex / Claude |
| 2026-11-18 09:33:14 WIB | `b4fe02c` | Alert review jurnal (**F4**), Bandingkan dalam Rupiah (**F5**), Bandingkan rasio keuangan (**F6**), alert gerak harga tak biasa (**F7**). | `CompareView.tsx`, `alerts.ts`, `journal.ts` | Codex / Claude |
| 2026-11-18 07:23:52 WIB | `39ddbf9` | Kartu *Since your last visit* (**F2**) dan alert penawaran SBN Ritel (**F3**). | `SinceLastVisit.tsx`, `alerts.ts` | Codex / Claude |
| 2026-11-18 06:55:14 WIB | `3bc249b` | Ringkasan biaya transaksi tercatat per bulan, tahun, aset, dan mata uang (**F1**). | `PortfolioCosts.tsx`, `PortfolioView.tsx` | Codex / Claude |
| 2026-11-18 06:44:51 – 12:45:37 WIB | `a545730`, `1e25b50`, `b681cee`, `f1bcbd5` | Kompilasi ide fitur, addendum TRD, dan antrean tugas Codex gelombang F1–F7 & G1–G4. | `docs/plans/`, `docs/tasks/` | Claude |
| 2026-11-17 23:05:55 WIB | `63ed1de` | Memperbaiki tes flaky catatan analis (`Date.now()` beda 1 ms). | `src/ai/dailyAnalyst.test.ts` | Claude |
| 2026-11-17 23:01:42 WIB | `c87210b` | Ringkasan mingguan watchlist pada Morning Brief edisi Senin (**T7**). | `morningBrief.ts`, `server.ts` | Codex / Claude |
| 2026-11-17 22:57:28 WIB | `5e28b1c` | Restrukturisasi Portofolio menjadi 5 tab + ringkasan & perubahan 24 jam (**T11**). | `PortfolioView.tsx`, `PortfolioSummary.tsx`, `router.ts` | Codex / Claude |
| 2026-11-17 22:33:59 WIB | `0db439d` | Ekspor/impor seluruh data pribadi tersinkron dengan pratinjau, gabung, atau ganti (**T6**). | `dataExport.ts`, `DataExportCard.tsx` | Codex / Claude |
| 2026-11-17 16:42:21 WIB | `d5e9a4d` | Jurnal keputusan investasi dengan snapshot bukti & ulasan 1M/1B/3B, tersinkron (**T9**). | `journal.ts`, `PortfolioJournal.tsx`, `sync.ts` | Codex / Claude |
| 2026-11-17 16:16:44 WIB | `89a6129` | Perubahan 1 bulan di Rotasi Sektor dari penutupan harian tersimpan (**T10**). | `sectorRotation.ts`, `SectorRotationView.tsx` | Codex / Claude |
| 2026-11-17 16:02:57 WIB | `33178ac` | Konsentrasi portofolio per aset, sektor, mata uang, negara, dan kelas (**T8**). | `PortfolioConcentration.tsx` | Codex / Claude |
| 2026-11-17 14:56:01 – 15:21:03 WIB | `666a8bb`, `2d1d8e0`, `7adda43` | Batas panggilan harian Gemini per hari WIB (**T5**), kode error alasan di diagnostik, dan keputusan pemilik memarkir Gemini. | `server/gemini.ts`, `geminiPolicy.ts`, `docs/plans/` | Codex / Claude |
| 2026-11-17 13:11:37 WIB | `a751323` | Cadangan harian/mingguan opsional ke Cloud Storage + skrip uji pulihkan (**T4**). | `server/backup.ts`, `scripts/restore-backup.mjs` | Codex / Claude |
| 2026-11-17 12:30:56 WIB | `30b9adb` | Kartu Kesegaran Data & endpoint `/api/freshness` (**T3**). | `server/freshness.ts`, `SettingsView.tsx` | Codex / Claude |
| 2026-11-17 12:11:22 WIB | `aa4ab7e` | Paginasi `SupabaseStore.keys()` (**T2**) dan kegagalan keras `check-i18n --fail` saat build. | `server/store.ts`, `scripts/check-i18n.mjs` | Codex / Claude |
| 2026-11-17 12:03:11 WIB | `07e2056` | Gerbang deploy (**T1**): `Dockerfile` menjalankan `lint`, `test`, `check-i18n` sebelum build. | `Dockerfile` | Codex / Claude |
| 2026-11-17 10:54:46 – 11:29:11 WIB | `c020a8c`, `36555ab`, `a829d72` | Alur kerja Codex (`AGENTS.md`, template tugas), tugas Codex pertama, Roadmap & TRD. | `AGENTS.md`, `docs/plans/`, `docs/tasks/` | Claude / Codex |
| 2026-11-16 05:58:11 – 15:40:33 WIB | `6ff0899`, `dbce7ba`, `34a7cc6` | Perapian dashboard Radar, 13 indeks negara tambahan + tombol layar penuh di World Globe, `.gitignore` backups. | `RadarView.tsx`, `WorldMarketGlobe.tsx`, `.gitignore` | Claude |
| 2026-11-15 15:58:02 – 22:37:47 WIB | `ebc5045`, `914d9c6`, `1a5b120`, `619c1f0`, `cdf1971` | Globe Indonesia & Dunia + wawasan dapur (musiman, anomali, keranjang), perbaikan audit DB tidak menimpa kosong, **Simulasi Monte Carlo** (tanpa tren masa lalu), validitas jejak IDX (saham likuid & minimal 30 hari). | `Globe.tsx`, `KitchenInsights.tsx`, `MonteCarloPanel.tsx`, `monteCarlo.ts`, `idxTrace.ts` | Claude |
| 2026-11-13 10:25:30 – 15:12:09 WIB | `8524bb7` s.d. `8274c2c` (16 commit) | **Migrasi ke Google Cloud Run** (`Dockerfile`, panduan, hapus sisa Vercel, aktifkan lagi SSE & FRED), 14 saham inti baru (6 BEI + 8 AS), idle tab stop stream, aturan akhir pekan trace, Fund Arena hold sesuai horizon + S&P 500, riwayat kota & 2018 Kitchen Radar. | `Dockerfile`, `server.ts`, `server/runtime.ts`, `docs/SETUP_CloudRun.md`, `assets.ts`, `server/staples.ts` | Claude / Pemilik |
| 2026-11-04 00:40:55 WIB | `f2dabe7` | Perbaikan laba terealisasi Paper Trading untuk aset ber-mata uang asing. | `src/utils/paperTrading.ts` | Claude |
| 2026-11-02 07:26:18 – 07:56:34 WIB | `8e5a506`, `612624f` | Penyegaran desain dasar & pemangkasan unduhan awal (lazy pages + kamus terpisah), serta **5 fitur baru**: Paper Trading, Cerita Saham, Dividen & Yield, Simulator DCA, Peta Panas (Heatmap). | `index.css`, `App.tsx`, `PaperTradingView`, `StockStoryView`, `DividendsView`, `DcaView`, `HeatmapView` | Claude |
| 2026-11-01 17:33:29 WIB | `9b9cac9` | Memangkas beban kerja tick serverless agar muat di batas CPU Vercel Hobby (4 jam/bulan). | `server.ts`, `server/crossSection.ts` | Claude |

---

## Oktober 2026

| Waktu (WIB) | Commit | Perubahan | Area / File | Oleh |
| :--- | :--- | :--- | :--- | :--- |
| 2026-10-30 15:11:54 WIB | `88d1738` | Menambahkan **Arena Dana AI** (`#/fund-arena`, 10 manajer simulasi US$100). | `src/ai/fundArena.ts`, `FundArenaView.tsx` | Claude |
| 2026-10-25 17:49:40 – 18:31:36 WIB | `0a6bbeb`, `c0df621`, `1a7946b`, `f034caf` | Filter/sortir AI Advisor, kartu "Minggu ini" di Kitchen Radar, dan halaman **Rotasi Sektor IDX** (`#/sectors`). | `AdvisorView.tsx`, `KitchenRadarView.tsx`, `SectorRotationView.tsx` | Claude |
| 2026-10-23 00:36:28 – 12:38:24 WIB | `1b3ab93` s.d. `d6dd3cc` (6 commit) | Dana asing SEKI Bank Indonesia (`.xls`), **Kitchen Radar** (PIHPS Bank Indonesia + pemicu MBG/KDMP), menu sidebar berkelompok dengan popup (`NAV_GROUPS`), dan trace harian seluruh saham BEI (`idxTrace`). | `server/xls.ts`, `server/staples.ts`, `Navigation.tsx`, `src/ai/idxTrace.ts` | Claude |
| 2026-10-22 00:01:44 – 18:33:51 WIB | `8ec9d33` s.d. `b53a707` (14 commit) | Sumber makro OECD/BIS/World Bank + 26 indikator tambahan + penjelasan dampak, inflasi BPS tabel 908, toggle harga crypto USD/IDR, skrip `status-check.mjs`, layar lebar 1680 px. | `macro.ts`, `oecd.ts`, `bpsInflation.ts`, `scripts/status-check.mjs`, `format.ts` | Claude |
| 2026-10-21 14:05:50 – 21:01:44 WIB | `3dfe1b8` s.d. `9d76268` (9 commit) | Migrasi mode **serverless Vercel + Supabase** (`BLUEPRINT.md`, `pg_cron`), stream harga Binance per detik langsung di browser, candle live horizon pendek, dan **Arena Model** (7 model di AI Advisor). | `server/runtime.ts`, `binanceLive.ts`, `src/ai/arena.ts`, `supabase/` | Claude / Pemilik |
| 2026-10-20 14:46:01 – 21:12:07 WIB | `f3a26b3`, `7a22010` | Infrastruktur online (`/api/diagnostics`, `generate-secrets.mjs`, Pink Sheet Bank Dunia, S&P 500 peers), **SBN Ritel**, **Analisis AI Harian**, dan **Recommendation Trace**. | `server/diagnostics.ts`, `server/sbn.ts`, `dailyAnalyst.ts`, `recommendationTrace.ts` | Claude |
| 2026-10-20 10:15:45 – 14:11:20 WIB | `8b49003` s.d. `5f5d501` (28 commit) | **Tahap 3 & Tahap 4:** sinkronisasi antar perangkat, alert & web push, screener IDX, Compare, analitik portofolio (TWR/dividen), Morning Brief, kartu emas Antam, Backtest, **sistem dua bahasa EN/ID**, Binance top-50 crypto, sentimen investasi multi-horizon + proyeksi teknikal, dan perluasan makro Indonesia. | `server/sync.ts`, `server/push.ts`, `src/i18n/`, `src/sentiment/`, `src/crypto/` | Claude |
| 2026-10-19 22:11:03 – 2026-10-20 07:16:10 WIB | `eafdf3f` s.d. `a7aadac` (13 commit) | **Tahap 2:** PWA, 962 saham IDX, pencarian header, Portofolio, forward test AI, kalender IDX, makro Indonesia, laporan keuangan (SEC + Yahoo), dan price stream SSE 5 detik. | `public/sw.js`, `idxStocks.json`, `PortfolioView.tsx`, `statements.ts`, `server.ts` | Claude |
| 2026-10-19 11:15:47 – 19:04:46 WIB | `599d500` s.d. `7cec3a0` (15 commit) | **Tahap 1 & Pondasi:** versi awal dari Google AI Studio + grafik cadangan, Mode Terminal ala Bloomberg, migrasi internal ke Inggris, live news hub SSE + geo-alert (plus perbaikan filter berita olahraga `0896f4e`), indeks & kurs global, AI Advisor, Profil Risiko, 117 aset, analisis bukti teknikal/fundamental, Quant Lab. | `server.ts`, `src/ai/`, `TerminalView.tsx`, `RadarView.tsx`, `QuantSimView.tsx` | Pemilik / Claude |

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan `CHANGELOG.md` dari seluruh 173 commit `git log` (konversi UTC+7 WIB) + catatan antrean lokal B1–B6 & D1. | Antigravity (executor) |
| 2026-12-30 23:40:39 WIB | Review Claude: koreksi baris 119eb04, 521faad, bce0df8 (file & perilaku yang salah), hapus catatan "belum di-commit", tambah 62145d5. | Claude |
| 2026-12-30 23:52:02 WIB | Menambahkan satu baris catatan deploy Cloud Run revisi `assetradar-00004-zqv` (commit `640db6c`). | Antigravity (executor) |
