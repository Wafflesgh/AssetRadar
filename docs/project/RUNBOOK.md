<!-- docs/project/RUNBOOK.md — Step-by-step operational guide for the owner of AssetRadar (Indonesian). -->

# Runbook Operasi — AssetRadar

Panduan langkah-demi-langkah untuk pemilik (Dilan) saat mengecek kesehatan aplikasi, memperbarui website, mengganti secret, menangani error, atau memeriksa biaya.

- **URL Live:** `https://assetradar-723223152324.asia-southeast1.run.app`
- **Project GCP:** `video-studio-516307` (`asia-southeast1`)
- **Service Cloud Run:** `assetradar`
- **Jadwal Cloud Scheduler:** `assetradar-tick` (`asia-southeast1`)

---

## 1. Cek Kesehatan Aplikasi (*Status Check*)
1. Cara termudah: ketik **`status check`** ke Claude/agen, atau jalankan dari folder proyek:
   ```bash
   node scripts/status-check.mjs https://assetradar-723223152324.asia-southeast1.run.app
   ```
2. Cek cepat lewat browser:
   - Buka `https://assetradar-723223152324.asia-southeast1.run.app/api/health` → harus tampil `"ok":true,"host":"cloudRun","serverless":true`.
   - Buka `https://assetradar-723223152324.asia-southeast1.run.app/api/sync/status` → harus tampil `"database":"firestore","enabled":true`.
   - Buka `https://assetradar-723223152324.asia-southeast1.run.app/api/cron/tick/last` → melihat hasil tick terakhir.
3. Di dalam aplikasi: buka **Pengaturan (`#/settings`)** → lihat kartu **Kesegaran data** dan **Server diagnostics**.

---

## 2. Redeploy Versi Terbaru ke Cloud Run
*(Catatan: di project `video-studio-516307` deploy dilakukan manual, tidak otomatis dari GitHub. `Dockerfile` otomatis membatalkan deploy bila `lint`, `test`, atau `check-i18n` gagal.)*

1. Pastikan sudah berada di folder proyek dan cabang `main` terbaru.
2. Jalankan perintah deploy (tetap mempertahankan pengaturan hemat & secret yang sudah terpasang):
   ```bash
   gcloud run deploy assetradar \
     --project=video-studio-516307 \
     --region=asia-southeast1 \
     --source=. \
     --allow-unauthenticated \
     --min-instances=0 \
     --max-instances=1 \
     --memory=1Gi \
     --cpu=1 \
     --timeout=600 \
     --cpu-throttling \
     --quiet
   ```
   *(Catatan: variabel env `FIRESTORE_PROJECT`, `VAPID_SUBJECT` dan binding 7 secret yang sudah terpasang di revisi sebelumnya otomatis ikut terbawa kecuali Anda mengubahnya dengan `--set-env-vars` / `--set-secrets`.)*
3. Tunggu ±2–3 menit sampai muncul `Service [assetradar] revision [...] is serving 100 percent of traffic`.
4. Verifikasi `/api/health` lalu catat hasilnya di `docs/project/DEPLOYMENT_LOG.md`.

---

## 3. Mengganti (*Rotate*) Sebuah Secret
**Jangan pernah** mengetik nilai secret di chat, log, atau kode.
1. Tambahkan versi baru secret di Google Cloud Console → **Security → Secret Manager** → pilih nama secret (mis. `CRON_TOKEN` atau `SYNC_PASSPHRASE`) → **New Version** → tempel nilai baru → **Add**.
2. Karena Cloud Run memakai `:latest`, buat revisi baru agar container mengambil versi terbaru (di Console: Cloud Run → `assetradar` → **Edit & Deploy New Revision** → **Deploy** tanpa ubah apa pun).
3. **Jika yang diganti adalah `CRON_TOKEN`:**
   - Perbarui juga header `Authorization: Bearer <token baru>` di **Cloud Scheduler → `assetradar-tick` → Edit**.
   - Perbarui juga secret repo `CRON_TOKEN` di **GitHub → `Wafflesgh/AssetRadar` → Settings → Secrets and variables → Actions**.
4. **Jika yang diganti adalah `SYNC_PASSPHRASE`:** login ulang di **Pengaturan → Sync** pada PC dan HP Anda.
5. Catat tanggal rotasi (tanpa nilainya!) di `docs/project/SECURITY.md`.

---

## 4. Menjeda / Menyalakan Kembali Jadwal (`assetradar-tick`)
Berguna jika ingin menghemat kuota CPU sementara atau saat pemeliharaan.
- **Via Console:** Google Cloud Console → **Cloud Scheduler** → klik `assetradar-tick` → klik **Pause** (atau **Resume**).
- **Via Terminal:**
  ```bash
  # Jeda:
  gcloud scheduler jobs pause assetradar-tick --location=asia-southeast1 --project=video-studio-516307
  # Nyalakan lagi:
  gcloud scheduler jobs resume assetradar-tick --location=asia-southeast1 --project=video-studio-516307
  # Jalankan sekali secara manual:
  gcloud scheduler jobs run assetradar-tick --location=asia-southeast1 --project=video-studio-516307
  ```
- *(Catatan: job yang di-pause tetap dihitung dalam kuota 3 job gratis/bulan Cloud Scheduler.)*

---

## 5. Penanganan Jika Muncul Error HTTP 503 / Spend Cap Tercapai
1. Buka **Cloud Run → `assetradar` → Logs** untuk melihat apakah error berasal dari batas biaya (*spend cap*) atau crash aplikasi.
2. Cek **Billing → Reports** di akun `010FE0-6C12BA-440C14` untuk memastikan tagihan nyata dan sisa kuota/kredit.
3. Jika disebabkan oleh *spend cap* yang tercapai (seperti insiden `INC-20261118-01`):
   - Jeda sementara `assetradar-tick` bila pemakaian CPU terlalu padat, atau ubah frekuensi dari tiap jam menjadi tiap 2–4 jam.
   - Tutup tab browser AssetRadar yang dibiarkan menyala lama.
   - Sesuaikan *spend cap* di konsol bila memang hanya karena estimasi sebelum diskon kuota gratis.
4. Catat kejadian dan solusinya di `docs/project/INCIDENT_LOG.md`.

---

## 6. Memulihkan Cadangan Data (*Restore*)
Ada dua jalur cadangan:
1. **Ekspor/Impor Data Pemilik (selalu tersedia di browser):**
   - Simpan cadangan berkala lewat **Pengaturan (`#/settings`) → Ekspor / impor data pribadi** (file JSON, simpan di tempat pribadi — berisi portofolio, watchlist, jurnal, dividen, alert, goals).
   - Untuk memulihkan di perangkat baru/kosong: unggah file JSON tersebut, lihat pratinjau, pilih **Gabung** atau **Ganti**.
2. **Cadangan Harian Cloud Storage (opsional, aktif hanya jika `GCS_BACKUP_BUCKET` diisi):**
   - Unduh satu file `.json.gz` dari bucket cadangan memakai akun pemilik.
   - Uji keutuhan checksum di memori (tidak menulis ke database):
     ```bash
     node scripts/restore-backup.mjs <nama-file.json.gz>
     ```
   - Untuk pemulihan penuh ke database, minta Claude memeriksa isi hasil uji dan memandu langkahnya.

---

## 7. Cek Biaya & Kredit Bulanan
1. Buka [Google Cloud Billing](https://console.cloud.google.com/billing/010FE0-6C12BA-440C14) → **Reports**.
2. Periksa **biaya sebelum kredit** dan **biaya setelah kredit / diskon Always Free** untuk bulan berjalan.
3. Periksa ukuran penyimpanan di **Artifact Registry → `cloud-run-source-deploy`** (pastikan ≤ 0,5 GB; kebijakan hapus otomatis sudah menyimpan maks 2 image terbaru).
4. **Pengingat penting:** cek ulang sebelum **12 Februari 2027** (tanggal kedaluwarsa kredit Free Trial) dan catat angka bulanan di `docs/project/COST_LOG.md`.

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan `RUNBOOK.md` v1.0 untuk operasional Cloud Run + Firestore + Secret Manager + Cloud Scheduler (sumber: `docs/SETUP_CloudRun.md`, `docs/CLOUD_RUN_FREE_TIER.md`, `docs/CLOUD_RUN_SETUP_REPORT.md`). | Antigravity (executor) |
