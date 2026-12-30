<!-- docs/project/ARCHITECTURE.md — System architecture of AssetRadar on Google Cloud Run + Firestore (Indonesian). -->

# Arsitektur Sistem — AssetRadar

Dokumen ini menjelaskan bagian-bagian utama AssetRadar, di mana masing-masing komponen berjalan, dan bagaimana data mengalir per **30 Des 2026** (sumber: `CLAUDE.md`, `Dockerfile`, `server/`, `docs/CLOUD_RUN_SETUP_REPORT.md`, commit `f9d39a2`, `bce0df8`, `0d7f896`).

## 1. Gambaran Ringkas (Apa Berjalan di Mana)

| Lapisan | Teknologi / Layanan | Lokasi | Tugas Utama |
| :--- | :--- | :--- | :--- |
| **Aplikasi Browser (PWA)** | React 19 + Vite 8 + Tailwind 4 + TypeScript, `lightweight-charts`, `recharts`, `d3-geo` | PC & HP pemilik | Tampilan UI 2 bahasa (`src/i18n/`), grafik TradingView/cadangan, WebSocket langsung Indodax & Binance, perhitungan lokal (portofolio, DCA, paper trading, Monte Carlo, stress test, laporan tahunan, impor CSV/Excel), penyimpanan `localStorage`, Service Worker (`public/sw.js`). |
| **Server Aplikasi** | Node.js 22 + Express (`server.ts` + modul `server/*.ts`), dijalankan lewat `tsx server.ts` | Google Cloud Run (`assetradar`, `asia-southeast1` / Singapore) | Menyajikan file statis `dist/`, semua endpoint `/api/*`, stream SSE harga & berita saat browser aktif, proxy/cache sumber data luar, sinkronisasi antar perangkat, Web Push, dan pemrosesan `/api/cron/tick` + `/api/cron/daily`. |
| **Database** | Google Firestore (`(default)`, mode Native, koleksi `kv`) | GCP `video-studio-516307`, `asia-southeast1` | Penyimpanan key-value permanen (`server/store.ts` `FirestoreStore`, nilai besar di-gzip & dipecah otomatis bila melebihi batas dokumen). Menggantikan Supabase sejak 30 Des 2026 (`f9d39a2`). |
| **Jadwal Tiap Jam** | Google Cloud Scheduler (`assetradar-tick`) | `asia-southeast1` (`5 * * * *` WIB) | Memanggil `POST /api/cron/tick` (timeout 300 dtk, 0 retry) untuk menjalankan alert, tugas harian, pindaian bertahap, dan cadangan. |
| **Jadwal Cadangan Harian** | GitHub Actions (`.github/workflows/daily-jobs.yml`) | GitHub (`Wafflesgh/AssetRadar`) | Cadangan pemanggil `POST {APP_URL}/api/cron/daily` pukul 07:35 & 16:20 WIB setiap hari. |
| **Penyimpanan Rahasia** | Google Cloud Secret Manager | GCP `video-studio-516307` | Menyimpan 7 secret terenkripsi dan menyuntikkannya ke Cloud Run saat container berjalan (akses lewat IAM service account). |
| **Registry & Build** | Cloud Build + Artifact Registry (`cloud-run-source-deploy`) | `asia-southeast1` | Membangun `Dockerfile` (termasuk deploy gate `lint`, `test`, `check-i18n --fail`, `vite build`). Kebijakan pembersihan menyimpan hanya 2 image terbaru agar di bawah kuota gratis 0,5 GB. |
| **Cadangan Opsional** | Google Cloud Storage (`GCS_BACKUP_BUCKET`, belum diaktifkan di project baru) | `asia-southeast1` (jika diaktifkan) | Salinan harian/mingguan data pemilik + jejak AI (`server/backup.ts`). |

## 2. Pengaturan Cloud Run Aktif
Sumber: `docs/CLOUD_RUN_SETUP_REPORT.md`, `CLAUDE.md`.
- **Project:** `video-studio-516307` (nomor proyek `723223152324`)
- **Service / Region:** `assetradar` / `asia-southeast1` (Singapore — wajib di luar AS agar Binance publik tidak diblokir)
- **URL:** `https://assetradar-723223152324.asia-southeast1.run.app`
- **Service Account Runtime:** `723223152324-compute@developer.gserviceaccount.com` (memiliki `roles/datastore.user` untuk Firestore dan `roles/secretmanager.secretAccessor` untuk 7 secret)
- **Mode Runtime:** `NODE_ENV=production`, `SERVERLESS=1` (di `Dockerfile`), `FIRESTORE_PROJECT=video-studio-516307`
- **Skala & Biaya:** `--min-instances=0`, `--max-instances=1`, `--cpu=1`, `--memory=1Gi`, `--timeout=600`, `--cpu-throttling` (*request-based billing*), `--allow-unauthenticated`
- **Deploy:** Manual dari folder proyek lewat `gcloud run deploy assetradar --source=.` (tidak ada auto-deploy GitHub di project ini).

## 3. Modul Server (`server/`)
- `server.ts` — aplikasi Express utama (`createApp()`), rute `/api/*`, hub harga & berita, AI Advisor, tick & tugas harian.
- `server/store.ts` — abstraksi penyimpanan key-value: `FirestoreStore` (aktif saat `FIRESTORE_PROJECT` diset), `SupabaseStore` (cadangan lama), dan `MemoryStore` (lokal/tanpa DB), plus kompresi gzip (`getPacked`/`setPacked`) dan pemecahan dokumen besar di Firestore.
- `server/runtime.ts` — deteksi `SERVERLESS`/`CLOUD_RUN`/`STREAMS`, helper timer (`everyMs`, `afterMs`, `streamEveryMs`).
- `server/sync.ts` — rute `/api/sync/status`, `/api/sync/login` (HMAC token 90 hari + `LoginLimiter`), `/api/sync/merge` (delta berdasarkan waktu server `s`).
- `server/push.ts` — Web Push VAPID (`/api/push/*`, `/api/alerts/history`), pengiriman notifikasi dan pembersihan langganan kedaluwarsa.
- `server/crossSection.ts` — pemindaian bertahap pasar IDX & AS (`scanStep`), sharding data mentah, dan perhitungan turunan (`deriveIfDue`).
- `server/binanceFeed.ts` — data pasar publik Binance (spot & futures) dengan *weight governor* ≤20% limit.
- `server/staples.ts` — harga bahan pokok PIHPS Bank Indonesia (21 bahan × 34 provinsi + kota sejak 2018), anomali, dan peta bulanan.
- `server/sbn.ts` — pembaca halaman produk SBN Ritel dari API CMS DJPPR Kemenkeu.
- `server/diagnostics.ts` — `/api/diagnostics` (uji jangkauan sumber luar, region, status fitur opsional tanpa menampilkan nilai secret).
- `server/freshness.ts` — `/api/freshness` (umur & status kesegaran tiap kumpulan data).
- `server/backup.ts` — cadangan harian/mingguan terkompresi ke Cloud Storage (aktif jika `GCS_BACKUP_BUCKET` diisi).
- `server/gemini.ts` & `server/geminiPolicy.ts` — rantai model cadangan Gemini + batas panggilan harian WIB (saat ini diparkir: `GEMINI_API_KEY` tidak dipasang).
- `server/xlsx.ts` & `server/xls.ts` — pembaca file Excel `.xlsx` (Pink Sheet Bank Dunia) dan `.xls` BIFF8 (SEKI Bank Indonesia) tanpa dependensi eksternal.

## 4. Sumber Data Eksternal

| Kategori | Sumber | Kunci API? | Catatan |
| :--- | :--- | :--- | :--- |
| **Harga saham, indeks, kurs, riwayat** | Yahoo Finance (`spark`, `chart`, `fundamentals-timeseries`, `quoteSummary`) | Tidak | Cache adaptif 5–15 dtk (buka) / 5 mnt (tutup) + backoff saat 429/5xx. |
| **Harga saham AS real-time** | Finnhub WebSocket | Opsional (`FINNHUB_API_KEY`, terpasang) | Maks 50 simbol (29 saham AS inti), sesi reguler saja, hanya di server. |
| **Kripto IDR** | Indodax (WebSocket publik browser + REST cadangan server) | Tidak | Real-time langsung di browser. |
| **Kripto global & derivatif** | Binance publik (WebSocket browser + REST server), CoinGecko | Tidak | Hanya data pasar publik; butuh server non-AS (`asia-southeast1`). |
| **Emas spot** | `gold-api.com` + Binance `XAUUSDT` (browser) + Yahoo `GC=F` | Tidak | Harga fisik Antam/Pegadaian diinput manual pemilik (tanpa scraping). |
| **Fundamental AS & daftar S&P 500** | SEC EDGAR (`companyfacts`), Wikipedia API | Tidak | SEC membutuhkan User-Agent aplikasi non-komersial. |
| **Berita live & konflik** | RSS langsung (CoinDesk, Cointelegraph, CNBC Indonesia, ANTARA, FXStreet, BBC World, Al Jazeera) + Google News RSS (ID & EN) | Tidak | Judul berita tampil dalam bahasa aslinya. |
| **Makro Indonesia & global** | Bank Indonesia (BI-Rate, SEKI `.xls`), BPS (tabel statis 908), OECD SDMX, BIS, World Bank + Pink Sheet (`.xlsx`), FRED | BPS opsional (`BPS_API_KEY`, terpasang); lainnya tidak | FRED memerlukan User-Agent aplikasi khusus. |
| **SBN Ritel** | DJPPR Kemenkeu (`api-djppr.kemenkeu.go.id`) | Tidak | Cache 12 jam, riwayat seri disimpan di Firestore. |
| **Harga pangan (Kitchen Radar)** | PIHPS Bank Indonesia (`hargapangan.id`), NOAA ONI (El Niño) | Tidak | Riwayat sejak 2018 diisi bertahap lewat tick. |
| **Grafik interaktif** | TradingView Widget resmi | Tidak | Hanya widget resmi + atribusi; cadangan memakai `lightweight-charts`. |

## 5. Secrets di Secret Manager (Nama Saja)
Sumber: `docs/CLOUD_RUN_SETUP_REPORT.md` (terpasang 30 Des 2026):
- **Terpasang di Secret Manager (7):** `CRON_TOKEN`, `SYNC_PASSPHRASE`, `SYNC_SESSION_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `BPS_API_KEY`, `FINNHUB_API_KEY`.
- **Variabel non-secret di Cloud Run:** `FIRESTORE_PROJECT=video-studio-516307`, `VAPID_SUBJECT`.
- **Tidak dipasang saat ini:** `GEMINI_API_KEY` (diparkir pemilik 17 Nov 2026), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `GCS_BACKUP_BUCKET`.

## 6. Diagram Alur Data
Lihat diagram visual lengkap di [diagrams/README.md](./diagrams/README.md) dan versi terbaru [diagrams/data-flow-v1-2026-12-30.md](./diagrams/data-flow-v1-2026-12-30.md).

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan `ARCHITECTURE.md` v1.0 untuk arsitektur Cloud Run + Firestore + Secret Manager + Cloud Scheduler (sumber: `CLAUDE.md`, `docs/CLOUD_RUN_SETUP_REPORT.md`, `server/`). | Antigravity (executor) |
