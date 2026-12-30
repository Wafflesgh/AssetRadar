<!-- docs/project/diagrams/README.md — Version index and immutability rule for AssetRadar data-flow diagrams (Indonesian). -->

# Diagram Alur Data AssetRadar

Folder ini menyimpan riwayat diagram alur data AssetRadar dalam format **Mermaid** (dapat dirender langsung di GitHub dan editor Markdown).

> **Aturan Versi Diagram (Wajib):**
> - **Jangan pernah mengedit atau menghapus file versi lama.** Setiap versi adalah catatan sejarah arsitektur pada tanggal tersebut.
> - Setiap kali terjadi **perubahan besar pada alur data** (misalnya pindah database, perubahan langkah tick, sumber harga/stream baru, atau perubahan alur sinkronisasi), buat file baru bernama `data-flow-v<N>-YYYY-MM-DD.md` dan tambahkan barisnya di tabel di bawah.

## Daftar Versi

| Versi | File | Tanggal (WIB) | Perubahan Utama | Sumber |
| :--- | :--- | :--- | :--- | :--- |
| v1 | [data-flow-v1-2026-12-30.md](./data-flow-v1-2026-12-30.md) | 2026-12-30 23:05:00 WIB | Diagram awal lengkap untuk arsitektur Google Cloud Run + Firestore `(default)` + Cloud Scheduler + GitHub Actions + Secret Manager (4 diagram: alur umum, alur harga, langkah tick tiap jam, dan sinkronisasi antar perangkat). | `CLAUDE.md`, `server.ts`, `server/store.ts`, `docs/CLOUD_RUN_SETUP_REPORT.md` |

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan indeks diagram alur data dan aturan versi tetap (sumber: permintaan pemilik, `CLAUDE.md`, `AGENTS.md`). | Antigravity (executor) |
