<!-- CLOUD_RUN_FREE_TIER.md — Reference checklist and requirements to keep AssetRadar within Google Cloud's Always Free tier (Indonesian). -->

# Requirement Google Cloud Free Tier — AssetRadar

Dokumen ini mencatat syarat, kuota gratis bulanan (*Always Free Tier*), dan pengaturan wajib agar **AssetRadar** di Google Cloud Run tetap **Rp0** (atau seminimal mungkin) di bawah akun billing `010FE0-6C12BA-440C14`.

> **Penting:** Semua kuota *Always Free Tier* dihitung **gabungan per Billing Account**, bukan per project. Karena `video-studio-516307` berbagi billing account dengan project lain (`studious-sphere-pn2tx`), total pemakaian keduanya dihitung bersama.

---

## 1. Status Akun & Kredit (per 30 Des 2026)

| Item | Nilai |
| :--- | :--- |
| Tipe akun | **Full account (pay-as-you-go)** |
| Project Cloud Run | `video-studio-516307` (`video-studio`, nomor `723223152324`) |
| Billing Account | `billingAccounts/010FE0-6C12BA-440C14` (IDR) |
| Kredit tersisa (screenshot Console) | ±**Rp731.869** (`Rp4.723.181 / Rp5.455.050` terpakai) |
| Kredit kedaluwarsa | **12 Februari 2027** |
| URL live | `https://assetradar-723223152324.asia-southeast1.run.app` |

> Setelah **12 Februari 2027** (atau bila kredit habis lebih dulu), pemakaian di atas kuota *Always Free Tier* akan **ditagih otomatis** ke metode pembayaran.

---

## 2. Kuota Always Free Tier Bulanan

| Layanan | Kuota Gratis / Bulan (per Billing Account) | Catatan |
| :--- | :--- | :--- |
| **Cloud Run** (request-based) | **2.000.000** request · **180.000 vCPU-detik** (±50 jam) · **360.000 GiB-detik** RAM | Berlaku di `asia-southeast1` sebagai potongan setara harga `us-central1` Tier 1. |
| **Cloud Scheduler** | **3 job** (93 job-hari / 31 hari) | Job yang di-*pause* tetap dihitung. |
| **Cloud Build** | **2.500 build-menit** | Khusus *default pool* (`e2-standard-2`). |
| **Artifact Registry** | **0,5 GB (500 MB)** penyimpanan | Gabungan semua image Docker di billing account. |

---

## 3. Requirement Konfigurasi Wajib (Cloud Run)

Agar pemakaian tidak membengkak di luar kuota gratis, service `assetradar` **wajib** memakai pengaturan berikut:

- [x] **Billing mode:** *Request-based* (`--cpu-throttling`) — CPU hanya berjalan & dihitung saat ada request.
- [x] **Minimum instances:** `0` (`--min-instances=0`) — mati total saat tidak ada pengunjung.
- [x] **Maximum instances:** `1` (`--max-instances=1`) — mencegah biaya membengkak saat lonjakan trafik/bot.
- [x] **CPU:** `1` (`--cpu=1`).
- [x] **Memory:** `1 GiB` (`--memory=1Gi`) — bisa dipertimbangkan turun ke `512 MiB` hanya jika sudah diuji tidak *out-of-memory*.
- [x] **Timeout:** `600` detik (`--timeout=600`).
- [x] **Region:** `asia-southeast1` (Singapore).
- [x] **Tanpa layanan berbayar tambahan:** jangan aktifkan GPU, Cloud SQL, atau *always-allocated CPU* (`--no-cpu-throttling`).

---

## 4. Checklist Pengaman Biaya & Operasional

- [ ] **Budget Alert aktif:** Buat budget di Google Cloud Billing (`010FE0-6C12BA-440C14`) sebesar **Rp10.000–Rp50.000**, **hilangkan centang "Include credits"**, ambang peringatan `50% / 90% / 100%`.
- [ ] **Catatan batas keras:** Budget alert hanya mengirim email. Untuk mematikan billing otomatis saat melewati budget, ikuti [Disable Billing Usage with Notifications](https://docs.cloud.google.com/billing/docs/how-to/disable-billing-with-notifications).
- [ ] **Cek ulang sebelum 12 Februari 2027:** Pastikan pemakaian berada di bawah kuota gratis. Jika tidak ingin risiko tertagih sama sekali, *unlink/disable* billing atau hapus service `assetradar`.
- [ ] **Tutup tab browser yang tidak dipakai:** Di Cloud Run, *live stream* SSE (`server/runtime.ts`) tetap aktif selama tab AssetRadar terbuka sehingga **vCPU terus dihitung**.
- [ ] **Jadwal `assetradar-tick` (Cloud Scheduler):** Gunakan **1 job saja** (maksimal gratis 3 job). Jangan atur terlalu sering — pertimbangkan tiap **2–4 jam** bila ingin ruang aman lebih besar.
- [ ] **Bersihkan image Docker lama:** Setelah deploy baru berhasil, hapus image lama di **Artifact Registry** agar total penyimpanan tetap di bawah **0,5 GB**.
- [ ] **Hindari deploy berulang tanpa perlu:** Setiap build memakan build-menit Cloud Build dan menyimpan image baru di Artifact Registry.
- [ ] **Secrets tetap pribadi:** Jangan pernah commit `.env` atau menyalin nilai secret ke kode/log; isi variabel opsional hanya lewat **Cloud Run → Variables & Secrets**.

---

## 5. Estimasi Kasar Pemakaian vCPU AssetRadar

Asumsi `1 vCPU`, `1 GiB RAM`, batas `tick` = **120 detik** (setelah di-set di Cloud Scheduler):

| Skenario | Estimasi vCPU-detik / bulan | Banding Kuota Gratis (180.000) |
| :--- | ---: | :--- |
| Tanpa scheduler, hanya dibuka sesekali (~15 mnt/hari) | ~27.000 | **Aman (Rp0)** |
| Scheduler tiap 4 jam (180× × 120 dtk) + buka ~15 mnt/hari | ~48.600 | **Aman (Rp0)** |
| Scheduler tiap 1 jam (720× × 120 dtk) tanpa tab terbuka lama | ~86.400 | **Aman (Rp0)** |
| Scheduler tiap 1 jam (720× × 120 dtk) + tab terbuka **1 jam/hari** | ~194.400 | **Berisiko sedikit lewat** |

*(Catatan: estimasi di atas belum termasuk pemakaian dari project lain yang berbagi billing account yang sama, serta akses bot ke URL publik.)*

---

## 6. Referensi Resmi

- [Google Cloud Free Program](https://docs.cloud.google.com/free/docs/free-cloud-features)
- [Cloud Run Pricing & Free Tier](https://cloud.google.com/run/pricing)
- [Cloud Scheduler Pricing](https://cloud.google.com/scheduler/pricing)
- [Artifact Registry Pricing](https://cloud.google.com/artifact-registry/pricing)
- [Cloud Build Pricing](https://cloud.google.com/build/pricing)
- [Disable Billing Usage with Notifications](https://docs.cloud.google.com/billing/docs/how-to/disable-billing-with-notifications)
