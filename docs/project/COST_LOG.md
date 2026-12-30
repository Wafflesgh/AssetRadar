<!-- docs/project/COST_LOG.md — Billing facts, Always Free tier limits, and monthly cost tracking table for AssetRadar (Indonesian). -->

# Cost Log — AssetRadar

Catatan fakta biaya, kredit, batas gratis (*Always Free Tier*), pengaman pengeluaran, serta tabel cek biaya bulanan.
- **Target biaya pemilik:** **< Rp50.000/bulan** (ideal **Rp0** di dalam *Always Free Tier*).
- **Billing Account aktif:** `billingAccounts/010FE0-6C12BA-440C14` (IDR, tipe **full account / pay-as-you-go** — dipakai bersama project `video-studio-516307` dan `studious-sphere-pn2tx`).

---

## 1. Fakta Biaya & Kredit Berdasarkan Tanggal

| Tanggal (WIB) | Kejadian / Fakta Biaya | Nominal / Status | Sumber |
| :--- | :--- | :--- | :--- |
| `2026-11-01 (jam tidak tercatat)` | Kuota gratis Vercel Hobby (4 jam CPU/bulan) habis karena tick tiap 10 mnt × 240 dtk; proyek dijeda sementara lalu diringankan. | Rp0 (paket Hobby gratis) | `CLAUDE.md`, commit `9b9cac9` |
| `2026-11-13 (jam tidak tercatat)` | Pindah ke Google Cloud Run (`847824464950`); pasang budget alert Rp50.000 dan spend cap Cloud Run Rp50.000. Project Vercel dihapus. | Target < Rp50.000/bln | `CLAUDE.md`, `docs/SETUP_CloudRun.md` |
| `2026-11-18 (jam tidak tercatat)` | Spend cap Cloud Run Rp50.000 tercapai (estimasi sebelum diskon); layanan sempat mengembalikan HTTP 503. **Tagihan nyata = Rp0** karena tertutup kuota gratis. | Tagihan nyata Rp0 | `CLAUDE.md` |
| `2026-11-19 13:14:15 WIB` | Pemilik menaikkan spend cap Cloud Run menjadi Rp100.000; anggaran waktu tick dipotong dari 300 dtk → 120 dtk. | Batas spend cap Rp100.000 | `CLAUDE.md`, commit `08fd009` |
| `2026-11-30 (jam tidak tercatat)` | Project GCP lama (`847824464950`) dihapus pemilik. | — | `CLAUDE.md` (`0d7f896`), pemilik |
| `2026-12-30 18:52:26 WIB` | Screenshot Billing Console pemilik: akun sudah **full account (pay-as-you-go)**; kredit terpakai **Rp4.723.181 / Rp5.455.050** (sisa **±Rp731.869**), kedaluwarsa **12 Februari 2027**. | Sisa kredit ±Rp731.869 | Screenshot pemilik, `docs/CLOUD_RUN_FREE_TIER.md` |
| `2026-12-30 20:32:31 WIB` | Pemasangan 7 secret di Secret Manager (`video-studio-516307`). Kuota gratis = 6 versi secret aktif/bulan → 1 versi ekstra ±US$0,06/bln (**±Rp1.000/bln**). Firestore `(default)` aktif dengan `freeTier: true`. Artifact Registry diset simpan maks 2 image (target ≤ 0,5 GB gratis). | Estimasi tambahan ±Rp1.000/bln di luar kuota gratis | `docs/CLOUD_RUN_SETUP_REPORT.md` |

---

## 2. Batas Google Cloud Always Free Tier (Gabungan per Billing Account)
Sumber: `docs/CLOUD_RUN_FREE_TIER.md`, dokumentasi resmi Google Cloud.

| Layanan | Kuota Gratis / Bulan | Pengaman di AssetRadar |
| :--- | :--- | :--- |
| **Cloud Run** (*request-based*) | **2.000.000** request · **180.000 vCPU-detik** (±50 jam) · **360.000 GiB-detik** RAM | `min=0`, `max=1`, `1 CPU`, `1 GiB`, `--cpu-throttling`, timeout `600` dtk; tab idle ≥30 mnt menghentikan stream & polling (`119eb04`). |
| **Firestore** (`(default)` Native) | **1 GiB** penyimpanan · **50.000** baca/hari · **20.000** tulis/hari · **20.000** hapus/hari | Hanya 1 pemilik; nilai besar dikompresi gzip. |
| **Cloud Scheduler** | **3 job** / bulan (93 job-hari) | Hanya **1 job** (`assetradar-tick`). |
| **Secret Manager** | **6 versi secret aktif** / bulan · 10.000 akses/bulan | Saat ini **7 secret** (+1 di atas gratis ≈ Rp1.000/bulan). |
| **Cloud Build** | **2.500 build-menit** / bulan (`e2-standard-2` default pool) | Deploy manual hanya saat ada perubahan (~2 menit/deploy). |
| **Artifact Registry** | **0,5 GB** penyimpanan / bulan | Kebijakan pembersihan otomatis simpan hanya **2 image terbaru** (`cloud-run-source-deploy`). |

> **Peringatan tanggal penting:** Kredit Free Trial habis pada **12 Februari 2027**. Karena akun sudah *full account*, setelah tanggal tersebut seluruh pemakaian di atas kuota *Always Free Tier* (termasuk gabungan dari project lain di billing account `010FE0-6C12BA-440C14`) akan ditagih ke metode pembayaran utama.

---

## 3. Tabel Cek Biaya Bulanan (Diisi Pemilik)
Cara cek: [Google Cloud Billing → Reports](https://console.cloud.google.com/billing/010FE0-6C12BA-440C14).

| Bulan | Tanggal Cek (WIB) | Biaya Sebelum Kredit (Rp) | Potongan Gratis / Kredit (Rp) | Tagihan Nyata (Rp) | Ukuran Artifact Registry (MB) | Catatan |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| 2026-12 | `2026-12-30 18:52:26 WIB` | *(belum dicek per layanan)* | Sisa kredit ±731.869 | *(belum tutup bulan)* | 223,3 MB *(1 image awal)* | Awal deploy ulang di `video-studio-516307`. |
| 2027-01 | *(isi saat cek)* | | | | | Cek sebelum kredit berakhir 12 Feb 2027. |
| 2027-02 | *(isi saat cek)* | | | | | Evaluasi biaya nyata setelah 12 Feb 2027. |

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan `COST_LOG.md` v1.0 merangkum sejarah biaya, kredit, Always Free Tier, dan tabel pemantauan bulanan (sumber: `CLAUDE.md`, `docs/CLOUD_RUN_FREE_TIER.md`, `docs/CLOUD_RUN_SETUP_REPORT.md`). | Antigravity (executor) |
