<!-- docs/project/README.md — Index of the AssetRadar project documentation set and mandatory update rule (Indonesian). -->

# Dokumentasi Proyek AssetRadar

Folder `docs/project/` adalah **catatan resmi proyek AssetRadar** untuk pemilik (Dilan) dan semua agen (Claude, Codex, Antigravity). Semua dokumen ditulis dalam Bahasa Indonesia yang sederhana dengan nama teknis (file, endpoint, layanan) tetap asli.

> **Aturan wajib ("setiap perubahan wajib dicatat"):**
> Setiap perubahan kode, perbaikan bug, deploy, atau error **wajib langsung dicatat** di folder ini sebelum pekerjaan dianggap selesai (sumber: `CLAUDE.md`, `AGENTS.md`, commit `60e50d5`).
> - Setiap perubahan fitur/kode → tambah entri baru di `CHANGELOG.md`.
> - Setiap error/insiden yang ditemui atau diperbaiki → tambah blok di `INCIDENT_LOG.md`.
> - Setiap deploy (berhasil atau gagal) → tambah entri di `DEPLOYMENT_LOG.md`.
> - Setiap perubahan besar pada alur data → buat file versi baru di `diagrams/data-flow-vN-YYYY-MM-DD.md` (**jangan** menghapus atau menimpa versi lama).
> - Jika perubahan memengaruhi ruang lingkup, fitur, keamanan, biaya, atau cara operasi → perbarui `BRD.md`, `PRD.md`, `ARCHITECTURE.md`, `SECURITY.md`, `COST_LOG.md`, atau `RUNBOOK.md`.
> - Format waktu wajib: `YYYY-MM-DD HH:MM:SS WIB` (jika jam tidak tercatat, tulis `YYYY-MM-DD (jam tidak tercatat)`).

## Daftar Dokumen

| Dokumen | Kegunaan |
| :--- | :--- |
| [BRD.md](./BRD.md) | **Business Requirements Document** — latar belakang, tujuan pemilik, aturan bisnis, batas biaya, dan hal di luar cakupan. |
| [PRD.md](./PRD.md) | **Product Requirements Document** — daftar lengkap halaman & fitur sesuai menu aplikasi (`NAV_GROUPS`), sumber data, status, keterbatasan, dan kebutuhan non-fungsional. |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | **Arsitektur Sistem** — bagaimana browser, server Express, Cloud Run, Firestore, Cloud Scheduler, GitHub Actions, Secret Manager, dan sumber data luar saling terhubung. |
| [diagrams/README.md](./diagrams/README.md) | **Indeks Diagram Alur Data** — daftar versi diagram Mermaid (`data-flow-v1-2026-12-30.md`, dll.) beserta aturan penomoran versi. |
| [CHANGELOG.md](./CHANGELOG.md) | **Catatan Perubahan** — riwayat seluruh perubahan dari awal proyek (terbaru di atas), dikelompokkan per bulan. |
| [DEPLOYMENT_LOG.md](./DEPLOYMENT_LOG.md) | **Log Deploy** — riwayat semua deploy (AI Studio, Vercel, Cloud Run lama & baru), pengaturan, hasil, dan kendala saat deploy. |
| [INCIDENT_LOG.md](./INCIDENT_LOG.md) | **Log Insiden & Error** — catatan setiap error, penyebab akar, perbaikan, commit, dan tindak lanjutnya. |
| [RUNBOOK.md](./RUNBOOK.md) | **Panduan Operasi Pemilik** — langkah praktis cek kesehatan, redeploy, ganti secret, jeda jadwal, atasi 503/spend cap, pulihkan cadangan, dan cek biaya. |
| [SECURITY.md](./SECURITY.md) | **Keamanan & Daftar Secret** — daftar nama secret (tanpa nilai), Firestore rules, autentikasi `/api/sync` & `/api/cron`, dan hal yang dilarang masuk git. |
| [COST_LOG.md](./COST_LOG.md) | **Catatan Biaya** — fakta kredit, spend cap, budget alert, batas Always Free Tier, dan tabel cek bulanan. |
| [GLOSSARY.md](./GLOSSARY.md) | **Glosarium** — penjelasan sederhana istilah teknis (tick, SSE, Firestore, secret, revision, spend cap, horizon sentimen, dll.). |

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan indeks dokumentasi proyek `docs/project/README.md` (sumber: permintaan pemilik, `CLAUDE.md`, `AGENTS.md`, commit `60e50d5`). | Antigravity (executor) |
