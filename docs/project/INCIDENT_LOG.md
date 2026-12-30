<!-- docs/project/INCIDENT_LOG.md — Chronological incident and error log for AssetRadar (newest first, Indonesian). -->

# Incident Log — AssetRadar

Catatan seluruh error, bug signifikan, dan gangguan operasional (terbaru di atas). Setiap insiden memiliki ID unik `INC-YYYYMMDD-NN`, waktu deteksi/perbaikan (WIB), dampak yang dilihat pemilik, penyebab akar, perbaikan, dan sumber bukti.

---

### INC-20261230-05 — API BIS Mengembalikan HTTP 503 Saat Status Check
- **Waktu terdeteksi:** `2026-12-30 20:40:19 WIB`
- **Waktu diperbaiki:** Belum (gangguan eksternal di pihak BIS; aplikasi tetap berjalan dengan 21/22 sumber aktif)
- **Yang dilihat pemilik:** `scripts/status-check.mjs` melaporkan `FAIL | Network / sources | 21/22 sources reachable... DOWN: BIS statistics API (HTTP 503)`.
- **Lokasi:** Sumber eksternal BIS (`src/utils/oecd.ts` / `/api/diagnostics`).
- **Penyebab akar:** Gangguan sementara (*503 Service Unavailable*) dari server API BIS sendiri.
- **Perbaikan:** Tidak ada perubahan kode diperlukan; indikator BIS memakai data tersimpan terakhir dan otomatis pulih saat server BIS kembali normal.
- **Verifikasi:** `node scripts/status-check.mjs` (sumber: `docs/CLOUD_RUN_SETUP_REPORT.md` §2–§3).
- **Tindak lanjut:** Pantau di `status check` berikutnya.

---

### INC-20261230-04 — Firestore Security Rules Belum Terpasang Saat Database Baru Dibuat
- **Waktu terdeteksi:** `2026-12-30 20:49:45 WIB`
- **Waktu diperbaiki:** `2026-12-30 20:50:15 WIB`
- **Yang dilihat pemilik:** Tidak tampak di UI, tetapi pengecekan Firebase Rules REST API mengembalikan `404 NOT_FOUND` (tidak ada ruleset terpasang pada database `(default)` yang dibuat lewat `gcloud`).
- **Lokasi:** GCP `video-studio-516307` → Firestore `(default)` (`projects/video-studio-516307/releases/cloud.firestore`).
- **Penyebab akar:** Pembuatan database Firestore via `gcloud firestore databases create` tidak otomatis memasang dokumen Security Rules.
- **Perbaikan:** Mengaktifkan `firebaserules.googleapis.com` dan merilis aturan *deny-all* (`allow read, write: if false;`) ke `releases/cloud.firestore` (ruleset `5e7647fc-479a-4af2-8065-bd34d79a34f0`), sementara server Cloud Run tetap mengakses via IAM `roles/datastore.user` (sumber: `docs/CLOUD_RUN_SETUP_REPORT.md` §4.1, commit `744a2e7`).
- **Verifikasi:** Read-back API mengonfirmasi aturan *deny-all* aktif dan `GET /api/sync/status` tetap mengembalikan `"database":"firestore"`.
- **Tindak lanjut:** Selesai; aturan dicatat di `docs/project/SECURITY.md`.

---

### INC-20261230-03 — `/api/diagnostics` Melaporkan `database`, `sync`, `push` Off Walau Firestore Aktif (+ Tes Timing Flaky)
- **Waktu terdeteksi:** `2026-12-30 20:40:19 WIB`
- **Waktu diperbaiki:** `2026-12-30 20:47:37 WIB` (kode) · `2026-12-30 20:51:10 WIB` (live revisi `assetradar-00003-w9b`)
- **Yang dilihat pemilik:** `status-check.mjs` dan kartu diagnostik menampilkan `database`, `sync`, `push` berstatus `off`, padahal Firestore sudah menyimpan 13 dokumen di koleksi `kv`.
- **Lokasi:** `src/utils/diagnostics.ts` (`setup[]`) dan tes timing `idxCloses`.
- **Penyebab akar:** Pemeriksaan `setup[]` di `src/utils/diagnostics.ts` hanya mengecek variabel Supabase (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`), belum menghitung `FIRESTORE_PROJECT`.
- **Perbaikan:** Commit `bce0df8` memperbarui `src/utils/diagnostics.ts` agar mengenali `FIRESTORE_PROJECT` sebagai database aktif dan menstabilkan tes timing. Dideploy ulang menjadi revisi `assetradar-00003-w9b`.
- **Verifikasi:** `GET /api/diagnostics` menampilkan `database`, `sync`, `push` = `configured: true`; `npm test` lulus (sumber: `docs/CLOUD_RUN_SETUP_REPORT.md` §4.3, commit `bce0df8`).
- **Tindak lanjut:** Selesai.

---

### INC-20261230-02 — Pembuatan Cloud Scheduler Gagal di Windows (`spawnSync` `shell: false`)
- **Waktu terdeteksi:** `2026-12-30 20:35:20 WIB`
- **Waktu diperbaiki:** `2026-12-30 20:35:40 WIB`
- **Yang dilihat pemilik:** Proses otomatis pembuatan job `assetradar-tick` berhenti sementara dengan `exit code null`.
- **Lokasi:** Skrip sementara di workstation Windows (bukan kode aplikasi).
- **Penyebab akar:** Di Node 22 Windows, `spawnSync('gcloud.cmd', ..., { shell: false })` menolak mengeksekusi batch `.cmd`.
- **Perbaikan:** Menjalankan `gcloud.cmd` dengan `shell: true` dan argumen yang dikutip aman (tanpa mencetak secret).
- **Verifikasi:** Job `assetradar-tick` terbuat (`ENABLED`) dan percobaan `run` pertama selesai HTTP 200 (sumber: `docs/CLOUD_RUN_SETUP_REPORT.md` §1 Step 4).
- **Tindak lanjut:** Selesai.

---

### INC-20261230-01 — Deploy Pertama Cloud Run Gagal `PERMISSION_DENIED` pada Bucket Sumber
- **Waktu terdeteksi:** `2026-12-30 19:10:31 WIB`
- **Waktu diperbaiki:** `2026-12-30 19:13:35 WIB`
- **Yang dilihat pemilik:** `gcloud run deploy --source=.` gagal sebelum tahap build container.
- **Lokasi:** GCP `video-studio-516307` → bucket `gs://run-sources-video-studio-516307-asia-southeast1`.
- **Penyebab akar:** Service account default `723223152324-compute@developer.gserviceaccount.com` ditolak membaca file zip sumber di bucket yang baru dibuat Cloud Run.
- **Perbaikan:** Memberikan role minimal `roles/storage.objectViewer` pada bucket `gs://run-sources-video-studio-516307-asia-southeast1` saja untuk `723223152324-compute@developer.gserviceaccount.com`.
- **Verifikasi:** Deploy ulang langsung berhasil (`assetradar-00001-qfj`) dan `/api/health` → `ok: true` (sumber: laporan deploy Antigravity 30 Des 2026).
- **Tindak lanjut:** Selesai.

---

### INC-20261125-02 — Temuan Audit #4–#7: Alert Cold Start, Detail Aset Macet Loading, Cache SW Pemilik, FOMC 2027
- **Waktu terdeteksi:** `2026-11-25 (jam tidak tercatat)` (audit kode `docs/antigravity/audit.md`)
- **Waktu diperbaiki:** `2026-11-25 14:52:36 WIB`
- **Yang dilihat pemilik:** (4) Alert push tidak memuat ulang setelah cold start/edit hingga 59 menit; (5) Halaman Detail Aset menampilkan *"Loading…"* selamanya tanpa tombol coba lagi saat feed gagal; (6) Service Worker menyimpan respons `/api/*` ber-token hingga setelah logout; (7) Jadwal FOMC habis 9 Des 2026.
- **Lokasi:** `server.ts`, `src/components/AssetDetailView.tsx`, `src/App.tsx`, `public/sw.js`, `src/ai/events.ts`.
- **Penyebab akar:** Lihat rincian #4–#7 di `docs/antigravity/audit.md`.
- **Perbaikan:** Commit `521faad` — `refreshServerAlerts()` dipanggil dari `streamTick` bila terakhir dimuat >60 dtk lalu (selama ada stream terbuka); `AssetDetailView` menampilkan "Data tidak tersedia" + Coba lagi (`onRetrySymbol` dari `App.tsx`); service worker tidak menyimpan permintaan yang membawa header Authorization; jadwal FOMC 2027 (revisi The Fed 12 Nov 2026). Catatan: alert belum dimuat ulang langsung saat sync merge — hanya lewat stream/tick.
- **Verifikasi:** `npm run lint`, `npm test`, `npm run build` lulus (commit `521faad`).
- **Tindak lanjut:** Selesai.

---

### INC-20261125-01 — Temuan Audit #1–#3: Polling Tab Idle Semalaman, Kelaparan Waktu Tick Malam, Privasi `/api/brief`
- **Waktu terdeteksi:** `2026-11-25 (jam tidak tercatat)` (audit kode `docs/antigravity/audit.md`)
- **Waktu diperbaiki:** `2026-11-25 14:50:30 WIB`
- **Yang dilihat pemilik:** (1) Tab PC yang dibiarkan idle memutus SSE tapi malah polling tiap 10 detik semalaman (membakar kuota Cloud Run); (2) Di jendela malam `idxTrace` memakan separuh anggaran 120 dtk sehingga `scanIdx`, `scanUs`, `backup`, dan `deriveIfDue` sering dilewati (`no time left`); (3) `GET /api/brief` tanpa login sempat menampilkan simbol watchlist & tanda `★` pemilik.
- **Lokasi:** `server.ts`, `src/services/marketDataService.ts`, `src/services/newsStream.ts`, `src/services/binanceLive.ts`, `src/utils/morningBrief.ts`.
- **Penyebab akar:** Lihat rincian #1–#3 di `docs/antigravity/audit.md`.
- **Perbaikan:** Commit `119eb04` — menghentikan semua polling dan Binance WS saat `idle`, membatasi jatah waktu `idxTrace` & memindahkan `backupStep`, serta menyembunyikan bagian pribadi `/api/brief` kecuali pemilik login.
- **Verifikasi:** `npm run lint`, `npm test`, `npm run build` lulus (commit `119eb04`).
- **Tindak lanjut:** Selesai.

---

### INC-20261118-01 — Cloud Run Mengembalikan HTTP 503 Karena Spend Cap Rp50.000 Tercapai
- **Waktu terdeteksi:** `2026-11-18 (jam tidak tercatat)`
- **Waktu diperbaiki:** `2026-11-19 13:14:15 WIB`
- **Yang dilihat pemilik:** Aplikasi tidak bisa diakses (HTTP 503) walau tagihan nyata Rp0 (tertutup kuota gratis), karena metrik *spend cap* Cloud Run Rp50.000 tercapai.
- **Lokasi:** Google Cloud Run (`assetradar-847824464950`), `server.ts` (`TICK_BUDGET_MS`).
- **Penyebab akar:** Anggaran tick 300 detik tiap jam + stream SSE membuat estimasi biaya sebelum diskon melewati ambang spend cap Rp50.000.
- **Perbaikan:** Pemilik menaikkan *spend cap* menjadi Rp100.000 (19 Nov) dan Claude memotong anggaran tick dari 300 dtk → 120 dtk (commit `08fd009`, sumber: `CLAUDE.md`).
- **Verifikasi:** Layanan aktif kembali dan tick selesai dalam ≤120 detik.
- **Tindak lanjut:** Pemangkasan polling idle ditambahkan pada 25 Nov (`119eb04`).

---

### INC-20261117-03 — Tes Flaky Catatan Analis (`Date.now()` Beda 1 ms)
- **Waktu terdeteksi:** `2026-11-17 23:05:55 WIB`
- **Waktu diperbaiki:** `2026-11-17 23:05:55 WIB`
- **Yang dilihat pemilik:** Tes otomatis sesekali gagal acak pada perbandingan stempel waktu catatan analis.
- **Lokasi:** `src/ai/dailyAnalyst.test.ts` (atau modul terkait).
- **Penyebab akar:** Dua pemanggilan `Date.now()` berurutan bisa selisih 1 milidetik.
- **Perbaikan:** Commit `63ed1de` menstabilkan perbandingan waktu pada tes.
- **Verifikasi:** `npm test` lulus konsisten.
- **Tindak lanjut:** Selesai.

---

### INC-20261117-02 — Kunci API Gemini Ditolak dengan Error Autentikasi
- **Waktu terdeteksi:** `2026-11-17 (jam tidak tercatat)`
- **Waktu diperbaiki:** `2026-11-17 15:21:03 WIB` (keputusan parkir fitur)
- **Yang dilihat pemilik:** Ringkasan AI Gemini tidak terisi; kedua kunci yang dicoba (kunci Cloud terikat service account dan kunci AI Studio) ditolak dengan error autentikasi.
- **Lokasi:** `server/gemini.ts`, konfigurasi env `GEMINI_API_KEY` Cloud Run.
- **Penyebab akar:** Penolakan autentikasi API dari sisi kunci Google (sumber: `docs/plans/DECISIONS.md` update 2026-11-17).
- **Perbaikan:** Menambahkan tampilan kode alasan error di `/api/diagnostics` tanpa mencetak kunci (`2d1d8e0`), lalu pemilik memutuskan memarkir Gemini (`7adda43`) — aplikasi tetap berjalan normal dengan teks berbasis aturan non-AI.
- **Verifikasi:** Diagnostik menampilkan `gemini.configured: false` dan semua skor/narasi tetap tampil.
- **Tindak lanjut:** Dapat diuji ulang nanti jika diperlukan.

---

### INC-20261117-01 — `SupabaseStore.keys()` Terpotong di 1.000 Baris (Bug Laten)
- **Waktu terdeteksi:** `2026-11-17 (jam tidak tercatat)` (review independen Codex)
- **Waktu diperbaiki:** `2026-11-17 12:11:22 WIB`
- **Yang dilihat pemilik:** Belum terasa, tetapi setelah ~2,7 tahun daftar tanggal `snap:`/`analysis:`/`brief:` akan terpotong diam-diam di 1.000 baris.
- **Lokasi:** `server/store.ts` (`SupabaseStore.keys()`).
- **Penyebab akar:** Satu permintaan GET PostgREST tanpa paginasi `Range`/`limit` dibatasi default 1.000 baris.
- **Perbaikan:** Commit `aa4ab7e` menambahkan paginasi pada `SupabaseStore.keys()` dan unit test 1.005 kunci.
- **Verifikasi:** `npm test` lulus (`Supabase keys returns all 1005 keys in order across two pages`).
- **Tindak lanjut:** Selesai (kini produksi memakai Firestore yang juga mendukung paginasi/list penuh).

---

### INC-20261115-01 — Kegagalan Baca Database Berisiko Menimpa Data Menjadi Kosong
- **Waktu terdeteksi:** `2026-11-15 (jam tidak tercatat)`
- **Waktu diperbaiki:** `2026-11-15 20:05:50 WIB`
- **Yang dilihat pemilik:** Berisiko menghapus riwayat tersimpan bila koneksi database gagal sesaat lalu server menyimpan state kosong.
- **Lokasi:** `server/` (alur baca/tulis database).
- **Penyebab akar:** Kegagalan baca yang diperlakukan seperti "data belum ada" dapat ditulis balik sebagai objek kosong.
- **Perbaikan:** Commit `1a5b120` memastikan kegagalan baca database tidak pernah disimpan ulang sebagai kosong.
- **Verifikasi:** `npm test` lulus.
- **Tindak lanjut:** Selesai.

---

### INC-20261104-01 — Laba Terealisasi Paper Trading Salah untuk Aset Mata Uang Asing
- **Waktu terdeteksi:** `2026-11-04 (jam tidak tercatat)`
- **Waktu diperbaiki:** `2026-11-04 00:40:55 WIB`
- **Yang dilihat pemilik:** Perhitungan untung/rugi terealisasi di Simulasi Trading keliru saat menjual aset berharga dolar/mata uang non-IDR.
- **Lokasi:** `src/utils/paperTrading.ts`.
- **Penyebab akar:** Konversi kurs beli vs jual pada perhitungan laba terealisasi.
- **Perbaikan:** Commit `f2dabe7` memperbaiki rumus laba terealisasi lintas mata uang beserta tesnya.
- **Verifikasi:** `npm test` lulus.
- **Tindak lanjut:** Selesai.

---

### INC-20261101-01 — Vercel Hobby Dijeda Karena Kuota CPU 4 Jam/Bulan Habis
- **Waktu terdeteksi:** `2026-11-01 (jam tidak tercatat)`
- **Waktu diperbaiki:** `2026-11-01 17:33:29 WIB` (peringanan sementara) · `2026-11-13` (migrasi permanen ke Cloud Run)
- **Yang dilihat pemilik:** Website di Vercel dijeda karena melebihi batas CPU gratis 4 jam/bulan.
- **Lokasi:** Hosting Vercel Hobby + `supabase/cron.sql` + `server.ts`.
- **Penyebab akar:** Jadwal tick berjalan terlalu sering (tiap 10 menit × 240 detik).
- **Perbaikan:** Jadwal diubah menjadi tiap jam × 90 detik (`9b9cac9`), lalu pada 13 Nov 2026 dipindahkan penuh ke Google Cloud Run (`8524bb7`).
- **Verifikasi:** Aplikasi berjalan normal di Cloud Run; project Vercel dihapus 13 Nov 2026.
- **Tindak lanjut:** Selesai.

---

### INC-20261019-02 — Judul Berita Olahraga Memicu Banner Peringatan Geopolitik (Perang)
- **Waktu terdeteksi:** `2026-10-19 (jam tidak tercatat)`
- **Waktu diperbaiki:** `2026-10-19 14:51:19 WIB`
- **Yang dilihat pemilik:** Banner merah peringatan geopolitik muncul karena judul berita olahraga yang memakai kata seperti "attack" / "strike".
- **Lokasi:** `src/utils/newsTags.ts` (`detectGeoAlert`).
- **Penyebab akar:** Pencocokan kata kunci konflik belum menyaring konteks berita olahraga.
- **Perbaikan:** Commit `0896f4e` menambahkan penyaring berita olahraga pada detektor geo-alert.
- **Verifikasi:** `npm test` lulus.
- **Tindak lanjut:** Selesai.

---

### INC-20261019-01 — Sinkronisasi AI Studio Sempat Menimpa Perubahan Terbaru
- **Waktu terdeteksi:** `2026-10-19 13:59:30 WIB` (commit `f86c39f`)
- **Waktu diperbaiki:** `2026-10-19 14:02:55 WIB`
- **Yang dilihat pemilik:** Perubahan fitur terbaru sempat tertimpa oleh commit sinkronisasi otomatis dari AI Studio.
- **Lokasi:** Repositori GitHub cabang `main`.
- **Penyebab akar:** AI Studio mendorong ulang versi lama ke repo.
- **Perbaikan:** Commit `9895ce2` memulihkan pekerjaan terbaru yang tertimpa.
- **Verifikasi:** Seluruh fitur kembali utuh di cabang `main`.
- **Tindak lanjut:** Pengembangan dilanjutkan penuh lewat repo lokal + GitHub (tidak lagi memakai sync AI Studio).

---

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan `INCIDENT_LOG.md` v1.0 merangkum 15 insiden utama dari riwayat git, audit kode, dan laporan deploy. | Antigravity (executor) |
| 2026-12-30 23:40:39 WIB | Review Claude: koreksi lokasi & isi perbaikan 521faad dan bce0df8 (src/utils/diagnostics.ts). | Claude |
