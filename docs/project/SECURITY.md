<!-- docs/project/SECURITY.md — Security posture, secret register (names only), Firestore rules, and auth controls for AssetRadar (Indonesian). -->

# Keamanan & Daftar Secret — AssetRadar

> **Aturan mutlak:** Tidak boleh ada satu pun nilai secret (kunci API, token, passphrase, private key) ditulis di dokumen ini, kode, chat, log, atau git. Hanya **nama** secret yang dicatat.

---

## 1. Daftar Secret (*Secret Register* — Nama Saja)
Sumber: `docs/CLOUD_RUN_SETUP_REPORT.md`, `CLAUDE.md`, `AGENTS.md`.

| Nama Secret | Disimpan Di | Siapa yang Boleh Baca | Terakhir Dibuat / Dirotasi (WIB) | Fungsi |
| :--- | :--- | :--- | :--- | :--- |
| `CRON_TOKEN` | Secret Manager (`video-studio-516307`), Cloud Scheduler header (`assetradar-tick`), GitHub Actions secret (`Wafflesgh/AssetRadar`), `.env` lokal | Service account Cloud Run (`723223152324-compute@developer.gserviceaccount.com`), Cloud Scheduler, GitHub Actions | `2026-12-30 20:32:31 WIB` *(dibuat di project baru; rotasi sebelumnya 2026-11-13)* | Autentikasi Bearer untuk `/api/cron/tick`, `/api/cron/daily`, `/api/analyst/run`, `/api/analyst/notes`. |
| `SYNC_PASSPHRASE` | Secret Manager (`video-studio-516307`), `.env` lokal | Service account Cloud Run | `2026-12-30 20:32:31 WIB` *(diunggah dari `.env`)* | Login pemilik (`POST /api/sync/login`) untuk sinkronisasi & rute pribadi. |
| `SYNC_SESSION_SECRET` | Secret Manager (`video-studio-516307`), `.env` lokal | Service account Cloud Run | `2026-12-30 20:32:31 WIB` *(diunggah dari `.env`)* | Kunci penandatanganan token sesi HMAC 90 hari. |
| `VAPID_PUBLIC_KEY` | Secret Manager (`video-studio-516307`), `.env` lokal | Service account Cloud Run *(dikirim ke browser lewat `/api/push/config` untuk daftar Web Push)* | `2026-12-30 20:32:31 WIB` *(diunggah dari `.env`)* | Kunci publik Web Push (VAPID). |
| `VAPID_PRIVATE_KEY` | Secret Manager (`video-studio-516307`), `.env` lokal | Service account Cloud Run saja | `2026-12-30 20:32:31 WIB` *(diunggah dari `.env`)* | Kunci privat penandatanganan Web Push (server saja). |
| `BPS_API_KEY` | Secret Manager (`video-studio-516307`), `.env` lokal | Service account Cloud Run saja | `2026-12-30 20:32:31 WIB` *(diunggah dari `.env`)* | App ID BPS untuk membaca inflasi tabel statis 908 (`webapi.bps.go.id`). |
| `FINNHUB_API_KEY` | Secret Manager (`video-studio-516307`), `.env` lokal | Service account Cloud Run saja | `2026-12-30 20:32:31 WIB` *(diunggah dari `.env`)* | WebSocket harga real-time saham AS di server (tidak pernah dikirim ke browser). |
| `APP_URL` *(bukan rahasia sensitif, disimpan di GitHub secrets)* | GitHub Actions secret (`Wafflesgh/AssetRadar`) | GitHub Actions (`daily-jobs.yml`) | `2026-12-30 20:32:31 WIB` | Alamat target Cloud Run (`https://assetradar-723223152324.asia-southeast1.run.app`). |
| `GEMINI_API_KEY` | **Tidak dipasang** *(diparkir pemilik 2026-11-17)* | — | — | Opsional narasi Gemini; saat ini dimatikan. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | **Tidak dipasang** *(kosong di `.env`)* | — | — | Opsional kirim ringkasan pagi ke Telegram. |
| `GCS_BACKUP_BUCKET` | **Tidak dipasang** *(opsional)* | — | — | Nama bucket Cloud Storage untuk cadangan harian/mingguan. |

---

## 2. Keamanan Database Firestore
Sumber: `docs/CLOUD_RUN_SETUP_REPORT.md` (§4.1), commit `744a2e7`.
- **Database:** `projects/video-studio-516307/databases/(default)` (mode Native, `asia-southeast1`).
- **Firestore Security Rules (terpasang & terverifikasi `2026-12-30 20:50:15 WIB`):**
  ```firestore
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /{document=**} {
        allow read, write: if false;
      }
    }
  }
  ```
  Semua akses langsung dari klien/browser ke Firestore **ditolak total**.
- **Akses server:** Hanya service account Cloud Run (`723223152324-compute@developer.gserviceaccount.com`) yang dapat membaca/menulis lewat IAM (`roles/datastore.user`).

---

## 3. Autentikasi Endpoint Penting
- **`/api/sync/*` (dan bagian pribadi `/api/brief`, `/api/push/*`, `/api/alerts/history`):**
  - Login lewat `POST /api/sync/login` dengan `SYNC_PASSPHRASE` (dilindungi `LoginLimiter` per-IP agar tidak mudah ditebak).
  - Mengembalikan token HMAC berlaku **90 hari**, dikirim sebagai header `Authorization: Bearer <token>`.
  - `GET /api/brief` tanpa login menyembunyikan daftar watchlist dan tanda `★` milik pemilik (commit `119eb04`).
  - Service Worker (`public/sw.js`) **tidak** men-cache respons dengan header `Authorization` atau rute `/api/sync/`, `/api/push/`, `/api/alerts/`, dan menghapus cache API saat logout (commit `521faad`).
- **`/api/cron/tick`, `/api/cron/daily`, `/api/analyst/run`, `/api/analyst/notes`:**
  - Dilindungi header `Authorization: Bearer <CRON_TOKEN>` (perbandingan aman waktu-konstan). Permintaan tanpa token yang cocok ditolak dengan HTTP `401`.
- **Impor file sekuritas (CSV/Excel, B4):** Diproses 100% di browser; file tidak pernah diunggah ke server.

---

## 4. Hal yang Dilarang Masuk Git / Image Docker
- File `.env`, `.env.*` (kecuali `.env.example`), `.env.vercel`, `.env.supabase-cron.sql` — sudah dikecualikan di `.gitignore` dan `.dockerignore`.
- Folder `backups/` (berisi ekspor data pribadi pemilik) dan `.claude/settings.local.json` — sudah dikecualikan di `.gitignore` dan `.dockerignore`.
- Token login, sesi sync (`assetradar_sync_session`), passphrase, dan kunci layanan (ekspor data pemilik `dataExport.ts` secara eksplisit mengecualikan kredensial dan sesi).
- Pesan error penuh dari API pihak ketiga yang berpotensi mengandung kunci (diagnostik Gemini hanya menampilkan kode alasan, commit `2d1d8e0`).

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan `SECURITY.md` v1.0 (daftar 7 secret aktif tanpa nilai, Firestore rules deny-all, autentikasi `/api/sync` & `/api/cron`, aturan git/dockerignore). | Antigravity (executor) |
