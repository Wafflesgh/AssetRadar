<!-- docs/project/GLOSSARY.md — Simple Indonesian glossary of technical and market terms used in AssetRadar. -->

# Glosarium Istilah AssetRadar

Penjelasan sederhana istilah teknis dan pasar yang sering muncul di dokumentasi dan laporan proyek ini.

| Istilah | Arti Sederhana |
| :--- | :--- |
| **Always Free Tier** | Jatah pemakaian gratis bulanan dari Google Cloud yang tidak kedaluwarsa (berlaku gabungan per akun billing). Selama pemakaian di bawah batas ini, tagihan = Rp0. |
| **Artifact Registry** | Tempat penyimpanan *image* Docker hasil build Cloud Run di Google Cloud. Jatah gratis 0,5 GB/bulan; kebijakan pembersihan di proyek ini hanya menyisakan 2 image terbaru. |
| **Average-cost (harga rata-rata)** | Cara menghitung modal pembelian saham/aset seperti di sekuritas Indonesia: total modal beli (termasuk biaya) dibagi jumlah unit yang masih dipegang. |
| **Budget Alert** | Peringatan email otomatis di Google Cloud Billing saat biaya mencapai persentase tertentu (mis. 50%, 90%, 100%). **Tidak** otomatis mematikan layanan. |
| **Cloud Build** | Layanan Google Cloud yang membaca `Dockerfile`, menjalankan `lint`/`test`/`check-i18n`/`build`, dan membuat *image* aplikasi sebelum tayang di Cloud Run. |
| **Cloud Run** | Layanan Google Cloud tempat website dan server Express AssetRadar berjalan dalam 1 container (`asia-southeast1` / Singapore). |
| **Cloud Scheduler** | Penjadwal otomatis Google Cloud yang memanggil endpoint `POST /api/cron/tick` setiap jam (menit ke-5 WIB). |
| **Cold start** | Saat Cloud Run dalam keadaan tidur (`min-instances=0`) lalu dibangunkan kembali ketika ada pengunjung atau tick pertama; butuh beberapa detik untuk menyala. |
| **Cross-section scan** | Pemindaian bertahap ratusan saham IDX/AS oleh server (dalam potongan kecil per tick) untuk menghitung peringkat sentimen dan valuasi relatif antar-saham. |
| **DCA (Dollar-Cost Averaging)** | Strategi menabung rutin dalam jumlah tetap setiap bulan tanpa menebak waktu terbaik. |
| **Deploy gate** | Pemeriksaan wajib di dalam `Dockerfile` (`npm run lint && npm test && node scripts/check-i18n.mjs --fail`) yang membatalkan deploy jika ada error atau teks belum diterjemahkan. |
| **Drawdown** | Penurunan persentase dari titik puncak tertinggi menuju titik terendah sebelum pulih kembali. |
| **Firestore** | Database NoSQL milik Google Cloud yang dipakai AssetRadar sejak 30 Des 2026 (database `(default)` mode Native di `asia-southeast1`, koleksi `kv`) menggantikan Supabase. |
| **Firestore Security Rules** | Aturan akses untuk klien langsung (browser/HP) ke Firestore. Di AssetRadar diset *deny-all* (`allow read, write: if false;`), sedangkan server Cloud Run tetap bisa baca/tulis lewat izin IAM. |
| **Forward test / Trace** | Pencatatan rekomendasi atau sinyal secara nyata setiap hari ke depan (bukan melihat ke belakang), lalu dinilai akurasinya saat jatuh tempo. |
| **GitHub Actions** | Layanan otomatisasi di GitHub yang menjalankan jadwal cadangan `.github/workflows/daily-jobs.yml` (07:35 & 16:20 WIB) untuk memanggil `/api/cron/daily`. |
| **Horizon sentimen** | Jangka waktu analisis sentimen di AssetRadar: **Pendek** (harian/mingguan), **Menengah** (beberapa minggu–bulan), dan **Panjang** (fundamental/berbulan-bulan). |
| **IAM (Identity and Access Management)** | Sistem izin akses internal Google Cloud (mis. memberi service account Cloud Run izin baca/tulis Firestore dan baca Secret Manager). |
| **i18n (Internationalization)** | Sistem dua bahasa aplikasi (`src/i18n/en.ts` dan `src/i18n/id.ts`). Script `scripts/check-i18n.mjs` memastikan tidak ada teks UI yang tertinggal tanpa terjemahan. |
| **Idle mode** | Kondisi ketika pengguna tidak menyentuh halaman selama 30 menit; aplikasi memutus stream dan polling agar Cloud Run bisa tidur dan menghemat kuota CPU. |
| **Monte Carlo** | Simulasi ribuan jalur kemungkinan harga di masa depan dengan mengacak ulang pergerakan harian historis aset itu sendiri (di AssetRadar tren masa lalu dinolkan agar bukan janji untung). |
| **PWA (Progressive Web App)** | Website yang bisa dipasang ke layar utama HP seperti aplikasi biasa dan punya Service Worker (`public/sw.js`) untuk aset statis/offline terbatas. |
| **Request-based billing** | Cara penagihan Cloud Run (`--cpu-throttling`) di mana CPU hanya menyala dan dihitung saat ada permintaan/stream yang aktif; saat sepi biaya CPU = 0. |
| **Revision** | Satu versi hasil deploy di Cloud Run (mis. `assetradar-00001-qfj`, `00002-bcw`, `00003-w9b`). Jika versi baru bermasalah, trafik bisa dikembalikan ke revisi lama. |
| **Secret / Secret Manager** | Nilai rahasia (token, passphrase, kunci API) yang disimpan terenkripsi di Google Cloud Secret Manager dan disuntikkan ke Cloud Run saat berjalan — tidak pernah ditulis di kode atau git. |
| **Spend cap** | Batas pengeluaran Cloud Run yang pernah dipasang pemilik (Rp50.000 lalu Rp100.000 pada Nov 2026); bila tercapai, Cloud Run menolak permintaan dengan error HTTP `503`. |
| **SSE (Server-Sent Events)** | Saluran satu arah dari server ke browser untuk mendorong pembaruan harga (`/api/market/price-stream`) dan berita (`/api/market/news-stream`) secara langsung tanpa polling berulang. |
| **Tick (`/api/cron/tick`)** | Tugas berkala tiap jam yang menjalankan pekerjaan latar bertahap (alert, tugas harian, pindaian saham/kalender/pangan, cadangan) dalam batas waktu ketat (120 detik). |
| **TWR (Time-Weighted Return)** | Cara mengukur kinerja portofolio agar setoran/tarikan uang tidak dianggap sebagai untung/rugi — hanya gerak harga dan dividen yang dihitung. |
| **VAPID** | Pasangan kunci kriptografi publik & privat yang dipakai browser dan server untuk mengirim notifikasi Web Push ke HP/PC. |
| **WIB** | Waktu Indonesia Barat (`Asia/Jakarta`, UTC+7). Semua jadwal harian, tanggal bursa BEI, dan stempel waktu dokumentasi proyek memakai WIB. |

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan glosarium istilah proyek v1.0 (sumber: `CLAUDE.md`, `docs/CLOUD_RUN_FREE_TIER.md`, `docs/CLOUD_RUN_SETUP_REPORT.md`). | Antigravity (executor) |
