<!-- docs/project/DEPLOYMENT_LOG.md — Complete deployment history of AssetRadar across AI Studio, Vercel, and Google Cloud Run (Indonesian). -->

# Deployment Log — AssetRadar

Catatan seluruh deploy aplikasi dari awal hingga produksi saat ini (terbaru di atas), termasuk pengaturan utama, hasil verifikasi, dan error yang sempat terjadi saat deploy.

---

## 2026-12-30 — Google Cloud Run (Project Baru: `video-studio-516307`)

### Deploy #4 — Revisi `assetradar-00004-zqv` (Live saat ini)
- **Waktu (WIB):** `2026-12-30 23:42:19 WIB` s.d. `2026-12-30 23:44:33 WIB` *(durasi build & deploy: **134 detik** / 2 menit 14 detik)*
- **Sumber:** Eksekusi `gcloud run deploy` oleh Antigravity + verifikasi browser & `status-check.mjs`, commit `640db6c`
- **Commit:** `640db6c` (*Project documentation set in docs/project*, di atas `62145d5` *Big features B1-B6 and design step 1*)
- **Layanan / URL:** `assetradar` (`asia-southeast1`) — `https://assetradar-723223152324.asia-southeast1.run.app`
- **Pengaturan:** Sama persis dengan `assetradar-00003-w9b`: `--min-instances=0`, `--max-instances=1`, `--cpu=1`, `--memory=1Gi`, `--timeout=600`, `--cpu-throttling` (*request-based*), `--allow-unauthenticated`, `FIRESTORE_PROJECT=video-studio-516307`, `VAPID_SUBJECT`, dan 7 secret dari Secret Manager.
- **Hasil:** **BERHASIL** (100% traffic).
  - `GET /api/health` → `{"ok":true,"host":"cloudRun","serverless":true,"uptimeSec":37}`
  - `GET /api/sync/status` → `{"enabled":true,"passphraseConfigured":true,"database":"firestore","loggedIn":false,...}`
  - `node scripts/status-check.mjs` → `Summary: 9 OK, 4 WARN, 1 FAIL` *(1 FAIL hanya dari upstream BIS statistics API HTTP 503 yang sudah tercatat di `INC-20261230-05`; fitur opsional aktif: `database, sync, push, cron, finnhub, bps`)*.
  - Verifikasi browser tanpa login: `#/portfolio/annual`, `#/portfolio/stress`, `#/portfolio/goals`, `#/calendar` (toggle *My stocks only* + jadwal mingguan termasuk FOMC), `#/story/aapl` (panel *Earnings reaction history* memuat 12 laporan + median + vs S&P 500), serta warna desain v2 baru pada mode terang & gelap terverifikasi (CSS `/assets/index-DWsRpwcG.css` memuat `#f1f5fb`, `#0284c7`, `#070b14`, `#38bdf8`).
- **Error saat deploy:** Tidak ada.

### Deploy #3 — Revisi `assetradar-00003-w9b` (digantikan `00004-zqv`)
- **Waktu (WIB):** `2026-12-30 20:51:10 WIB` *(selesai; mulai ~20:49 WIB, durasi 2 menit 4 detik)*
- **Sumber:** `docs/CLOUD_RUN_SETUP_REPORT.md` (§4), commit `bce0df8` / `744a2e7`
- **Commit:** `bce0df8` (*Count Firestore as the database in diagnostics; steady a timing test*)
- **Layanan / URL:** `assetradar` (`asia-southeast1`) — `https://assetradar-723223152324.asia-southeast1.run.app`
- **Pengaturan:** `--min-instances=0`, `--max-instances=1`, `--cpu=1`, `--memory=1Gi`, `--timeout=600`, `--cpu-throttling` (*request-based*), `--allow-unauthenticated`, `FIRESTORE_PROJECT=video-studio-516307`, `VAPID_SUBJECT`, 7 secret dari Secret Manager.
- **Perubahan bersamaan:** Firestore Security Rules *deny-all* (`allow read, write: if false;`) dipasang ke `projects/video-studio-516307/releases/cloud.firestore` (ruleset `5e7647fc-479a-4af2-8065-bd34d79a34f0`).
- **Hasil:** **BERHASIL** (100% traffic). `/api/health` → `ok: true, host: "cloudRun"`; `/api/sync/status` → `database: "firestore", enabled: true`; `/api/diagnostics` `setup[]` → `database`, `sync`, `push`, `cron`, `finnhub`, `bps` semuanya `configured: true`.
- **Error saat deploy:** Tidak ada.

### Deploy #2 — Revisi `assetradar-00002-bcw` (Firestore + 7 Secrets + Scheduler + GitHub + Artifact Registry)
- **Waktu (WIB):** `2026-12-30 20:35:06 WIB` *(selesai; durasi 2 menit 12 detik)*
- **Sumber:** `docs/CLOUD_RUN_SETUP_REPORT.md` (§1–§3), commit `f9d39a2`
- **Commit:** `f9d39a2` (*Add Google Firestore as a database option for Cloud Run*)
- **Pengaturan:** Sama dengan revisi 00001 + `FIRESTORE_PROJECT=video-studio-516307`, `VAPID_SUBJECT`, dan 7 Secret Manager (`CRON_TOKEN`, `SYNC_PASSPHRASE`, `SYNC_SESSION_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `BPS_API_KEY`, `FINNHUB_API_KEY`). Database Firestore `(default)` Native di `asia-southeast1` dibuat (`freeTier: true`), Cloud Scheduler `assetradar-tick` (`5 * * * *` WIB, deadline 300 dtk, 0 retry) dibuat & diuji sukses (HTTP 200, 13 dokumen tersimpan di koleksi `kv`), GitHub secrets `APP_URL` & `CRON_TOKEN` diset, kebijakan Artifact Registry menyimpan 2 image terbaru dipasang.
- **Hasil:** **BERHASIL** (100% traffic).
- **Error saat setup Scheduler:**
  - *Error:* Skrip bantu pembuatan Cloud Scheduler gagal di percobaan pertama (`exit code null` / `1`) saat memanggil `gcloud.cmd` di Windows Node 22 dengan `shell: false`.
  - *Penyebab:* File `.cmd` pada Windows tidak bisa dijalankan langsung oleh `spawnSync` dengan `shell: false`.
  - *Perbaikan:* Menjalankan `gcloud.cmd` dengan `shell: true` dan pengutipan argumen yang benar (tanpa mencetak token). Pembuatan dan eksekusi pertama `assetradar-tick` langsung sukses.

### Deploy #1 — Revisi `assetradar-00001-qfj` (Deploy Awal di Project `video-studio-516307`)
- **Waktu (WIB):** `2026-12-30 19:13:35 WIB` *(selesai; percobaan pertama gagal pukul 19:10:31 WIB)*
- **Sumber:** Laporan deploy Antigravity 30 Des 2026, commit `279034e`
- **Commit:** `521faad` (sebelum penambahan Firestore)
- **Pengaturan:** Mode dasar tanpa env/secret/scheduler; `--min-instances=0`, `--max-instances=1`, `--cpu=1`, `--memory=1Gi`, `--timeout=600`, `--cpu-throttling`, `--allow-unauthenticated`, region `asia-southeast1`.
- **Hasil:** **BERHASIL** pada percobaan kedua (`GET /api/health` → `{"ok":true,"host":"cloudRun","serverless":true}`, `GET /` → HTTP 200).
- **Error saat deploy (percobaan pertama):**
  - *Error:* `PERMISSION_DENIED: Build failed because the default service account is missing required IAM permissions... IAM permission denied for service account 723223152324-compute@developer.gserviceaccount.com` saat membaca arsip sumber di `gs://run-sources-video-studio-516307-asia-southeast1`.
  - *Penyebab:* Service account default Compute Engine (`723223152324-compute@developer.gserviceaccount.com`) belum memiliki izin eksplisit `roles/storage.objectViewer` pada bucket sumber yang baru dibuat Cloud Run.
  - *Perbaikan:* Menambahkan binding minimal `roles/storage.objectViewer` khusus pada bucket `gs://run-sources-video-studio-516307-asia-southeast1` untuk `723223152324-compute@developer.gserviceaccount.com`. Redeploy langsung berhasil dalam 2 menit 25 detik.

---

## November 2026 — Google Cloud Run (Project Lama `847824464950`, Sudah Dihapus)

### Penghapusan Project Lama
- **Waktu (WIB):** `2026-11-30 (jam tidak tercatat)`
- **Sumber:** `CLAUDE.md` (diperbarui di `0d7f896`), pemilik
- **Keterangan:** Project GCP lama (`847824464950`) dihapus oleh pemilik pada 30 Nov 2026.

### Pembaruan Anggaran Tick & Spend Cap
- **Waktu (WIB):** `2026-11-18 (jam tidak tercatat)` s.d. `2026-11-19 13:14:15 WIB`
- **Sumber:** `CLAUDE.md`, commit `08fd009`
- **Keterangan:** Pada 18 Nov 2026, *spend cap* Cloud Run Rp50.000 tercapai (tagihan nyata Rp0 karena kuota gratis) sehingga layanan sempat mengembalikan 503. Pemilik menaikkan *spend cap* menjadi Rp100.000 pada 19 Nov 2026 dan anggaran waktu tick dipotong dari 300 dtk → 120 dtk (`08fd009`).

### Migrasi & Deploy Awal ke Google Cloud Run (`assetradar-847824464950`)
- **Waktu (WIB):** `2026-11-13 10:25:30 WIB` – `2026-11-13 13:49:34 WIB`
- **Sumber:** `CLAUDE.md`, `docs/SETUP_CloudRun.md`, commit `8524bb7`, `04606d4`, `304ac97`, `950d057`, `f4a478b`
- **URL lama:** `https://assetradar-847824464950.asia-southeast1.run.app`
- **Pengaturan:** Continuous deploy dari GitHub `main` lewat Cloud Build (`Dockerfile`), region `asia-southeast1`, `min=0`, `max=1`, `1 GiB RAM`, `1 CPU`, timeout 600 dtk, *request-based billing*, database Supabase (`assetradar_kv`), Cloud Scheduler `assetradar-tick` (`5 * * * *` WIB), `pg_cron` Supabase dihentikan, `CRON_TOKEN` diganti 13 Nov, `GEMINI_API_KEY` tidak dipasang.
- **Hasil:** **BERHASIL**. Project Vercel dan file sisa Vercel (`vercel.json`, `server/vercelEntry.ts`, `scripts/build-vercel.mjs`) dihapus pada hari yang sama (`950d057`).

---

## Oktober – Awal November 2026 — Era Vercel + Supabase (Dihentikan)

### Penghentian Vercel Hobby
- **Waktu (WIB):** `2026-11-01 17:33:29 WIB` (peringatan & pemangkasan) → `2026-11-13 (jam tidak tercatat)` (dihapus pemilik)
- **Sumber:** `CLAUDE.md`, `docs/BLUEPRINT.md`, commit `9b9cac9`, `304ac97`
- **Alasan berhenti:** Kuota gratis **4 jam CPU/bulan** pada paket Vercel Hobby habis pada 1 Nov 2026 akibat tick yang berjalan tiap 10 menit × 240 detik. Meski sudah diringankan jadi tiap jam × 90 detik (`9b9cac9`), pemilik memutuskan pindah ke Google Cloud Run pada 13 Nov 2026.

### Deploy Serverless Vercel + Supabase
- **Waktu (WIB):** `2026-10-21 17:01:51 WIB`
- **Sumber:** `docs/BLUEPRINT.md`, commit `3dfe1b8`, `02bda74`, `a2b6e91`, `655cbbf`
- **Pengaturan:** Front end statis di CDN Vercel + 1 fungsi Node `sin1` (maks 300 dtk), database Supabase Postgres (`assetradar_kv`), jadwal `pg_cron` + `pg_net` Supabase (`supabase/cron.sql`), cadangan GitHub Actions `daily-jobs.yml`.

---

## Oktober 2026 — Era Awal Google AI Studio (Build Mode)

- **Waktu (WIB):** Sebelum `2026-10-19 11:15:47 WIB` (tanggal pasti pembuatan awal di AI Studio: *(jam tidak tercatat)*)
- **Sumber:** `CLAUDE.md`, commit `599d500`, `9895ce2`
- **Keterangan:** Versi awal AssetRadar dibangun menggunakan Google AI Studio (Build mode, Gemini), lalu dipindahkan ke repositori GitHub `Wafflesgh/AssetRadar` pada 19 Okt 2026 (`599d500`).

---

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan `DEPLOYMENT_LOG.md` v1.0 merangkum seluruh riwayat deploy AI Studio, Vercel, dan Google Cloud Run beserta error deploy dan perbaikannya. | Antigravity (executor) |
| 2026-12-30 23:52:02 WIB | Menambahkan catatan Deploy #4 revisi `assetradar-00004-zqv` (commit `640db6c`, fitur B1–B6 + D1 + docs/project) dan hasil verifikasi live. | Antigravity (executor) |
