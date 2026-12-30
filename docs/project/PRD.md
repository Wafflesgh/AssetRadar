<!-- docs/project/PRD.md — Product Requirements Document for AssetRadar grouped by NAV_GROUPS (Indonesian). -->

# PRD — Product Requirements Document (AssetRadar)

| Versi | Tanggal (WIB) | Ringkasan | Oleh |
| :--- | :--- | :--- | :--- |
| 1.0 | 2026-12-30 23:05:00 WIB | Inventaris lengkap fitur per grup menu `NAV_GROUPS`, status tugas B1–B6 & D1, serta kebutuhan non-fungsional. | Antigravity (executor) |

## 1. Peta Fitur Berdasarkan Menu Aplikasi (`NAV_GROUPS`)
Sumber struktur menu: `src/components/Navigation.tsx`, `src/utils/router.ts`, `CLAUDE.md`.

### Grup 1 — Radar (`#/radar`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Radar** (`#/radar`) | Ringkasan cepat seluruh pasar harian. | Pencarian aset, kartu *Since your last visit* (F2), Quick Chart, Movers (termasuk Live 5m), Peta Dunia (`WorldMarketGlobe` + titik geo-alert), Top 20 kapitalisasi, tabel 7 kelompok aset, pita berita live, banner geo-alert. | Indodax WS/REST, Binance WS, Yahoo spark, CoinGecko, gold-api, RSS/Google News. | **Live** | Saham BEI/kurs tidak ada sumber per detik gratis; emas/saham AS di tab browser pakai indikasi proksi Binance bila tersedia. |

### Grup 2 — Terminal (`#/terminal`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Terminal** (`#/terminal`) | Pantauan cepat ala Bloomberg gelap dengan perintah ketik. | Mode gelap khusus (`.terminal-root`), QuickBar, filter pasar, ticker berjalan, perintah `CMP`, `CAL`, `IDMACRO`, `BRIEF`, `SENT`, `LVL`, `RANK`, `BINANCE`, `BNB <PAIR>`, `CURV`, grafik candle. | Semua endpoint pasar, berita, sentimen, makro, dan yield curve server. | **Live** | Perintah terminal tetap dalam Bahasa Inggris sesuai aturan proyek. |

### Grup 3 — Pasar Saham Indonesia (`nav.group.idx`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Saham BEI** (`#/idx`) | Menjelajahi seluruh 962 emiten BEI. | Tabel emiten dari `src/config/idxStocks.json`, filter, harga terbaru dari sapuan berkala, konteks volume harian (G2). | Yahoo quotes/sweep + ekspor manual `idx.co.id`. | **Live** | Daftar emiten diperbarui manual (`scripts/update-idx-stocks.mjs`) karena `idx.co.id` memblokir server. |
| **Cerita Saham** (`#/story/<id>`) | Membaca kisah satu saham dalam kalimat sederhana. | Ringkasan kalimat, grafik mingguan 5T, episode drawdown (G1), strip sentimen, dividen + harga sekitar ex-date (G4), rasio tahunan, dan panel **Reaksi Laporan Keuangan (B3)**. | `/api/market/daily`, `/api/track/asset`, `/api/idx/calendar`, `/api/fundamentals/statements`. | **Live** *(B3: sudah di-commit `62145d5`, live setelah deploy berikutnya)* | Tanggal rilis laporan keuangan historis (B3) tersedia untuk saham AS (SEC `filed`), tidak tersedia untuk emiten BEI dari sumber saat ini. |
| **Rotasi Sektor** (`#/sectors`) | Melihat sektor BEI mana yang memimpin atau tertinggal. | Kuadran Leading/Improving/Weakening/Lagging, perubahan 1H/1M/1B (T10), breadth, top 3 naik/turun, pendorong makro/komoditas per sektor. | `/api/sectors/idx` (dari sapuan IDX & riwayat tersimpan). | **Live** | Perubahan 1B bergantung pada riwayat harian yang tersimpan dari tick. |
| **Screener IDX** (`#/screener`) | Menyaring saham BEI berdasarkan rasio & harga. | Filter kriteria fundamental/harga, simpan screen tersinkron (`screens`). | `/api/screener/idx` (pindaian pelan bertahap di tick). | **Live** | Data rasio terisi bertahap lewat beberapa putaran tick setelah cold start/reset DB. |
| **Dividen & Yield** (`#/dividends`) | Menemukan jadwal dividen & emiten ber-yield konsisten. | Dividen 60 hari ke depan, peringkat yield dengan syarat minimal tahun membagi. | `/api/idx/dividends` (dari cache kalender 5T + harga IDX). | **Live** | Bergantung pada kelengkapan pindaian kalender IDX. |
| **Kalender** (`#/calendar`) | Satu kalender pasar pribadi & emiten. | Agenda emiten (earnings, ex-dividend, payment, split), ditambah **Kalender Pasar Pribadi (B6)**: FOMC, makro, masa penawaran SBN Ritel, kelompok mingguan WIB, toggle *"Saham saya saja"*. | `/api/idx/calendar`, `FOMC_MEETINGS`, `/api/macro/indonesia`, `/api/sbn/retail`. | **Live** *(B6: sudah di-commit `62145d5`, live setelah deploy berikutnya)* | Jadwal BI-Rate otomatis hanya muncul jika tersedia di sumber makro. |

### Grup 4 — Pasar & Grafik (`nav.group.markets`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Peta Panas** (`#/heatmap`) | Visualisasi cepat naik-turun pasar. | Treemap squarified bertingkat (aset Radar, 120 saham BEI, watchlist, portofolio, paper trading; 24J/7H). | Harga live + `/api/market/idx`. | **Live** | Hanya menampilkan aset dengan data harga/kapitalisasi valid. |
| **Crypto (Binance)** (`#/crypto`, `#/crypto/<PAIR>`) | Memantau 50 kripto terbesar & derivatif publik. | Daftar pasangan USDT/IDR, toggle tampilan USD/IDR, detail pasangan, klines, funding/open interest, Fear & Greed. | Binance API publik + WebSocket browser (`binanceLive.ts`), Indodax. | **Live** | Hanya data pasar publik (tanpa akun/order); Binance memblokir IP server AS (wajib region Singapore). |
| **Bandingkan** (`#/compare?s=`) | Membandingkan 2–4 aset sekaligus. | Grafik ternormalisasi (1M s.d. MAX), perbandingan dalam Rupiah (F5), dan perbandingan rasio fundamental (F6). | `/api/market/daily`, `/api/fundamentals/statements`. | **Live** | Periode MAX mulai dari tanggal paling awal semua aset yang dibandingkan memiliki data. |
| **Detail Aset** (`#/asset/<id>`) | Analisis mendalam satu aset. | Harga live/indikasi, grafik TradingView + grafik cadangan, kartu emas Antam (khusus XAU/USD), Sentimen investasi multi-horizon, Level teknikal, Simulasi Monte Carlo, Riwayat rekomendasi, Laporan keuangan, Kalender korporasi. | `/api/market/history`, `/api/market/analysis`, `/api/sentiment/v2`, `/api/projections`, `/api/fundamentals/statements`, `/api/market/daily`. | **Live** | Beberapa simbol TVC (`N225`, `HSI`, `STI`, `DXY`) selalu memakai grafik cadangan karena batasan widget TradingView. |

### Grup 5 — AI & Analisis (`nav.group.ai`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AI Advisor** (`#/advisor`) | Saringan statistik 20/60 hari berbasis walk-forward. | Daftar aset `ai: true`, verdict (*Favorable* hanya jika lulus uji holdout), hit rate vs base rate, Arena Model (7 model), Live Track Record, Trace & akurasi metode. | `/api/ai/outlook`, `/api/ai/forward-track`, `/api/ai/arena-live`, `/api/track/summary`. | **Live** | Model arena belum konsisten mengalahkan tebakan dasar — ditampilkan jujur; bukan nasihat keuangan. |
| **Arena Dana AI** (`#/fund-arena`) | Menguji 10 manajer AI dengan US$100 uang pura-pura. | Peringkat 10 manajer, nilai live US$, pembanding beli-tahan IHSG & S&P 500, penyesuaian otomatis malam hari. | `/api/fund-arena` (job harian `fundArena`). | **Live** | Uang simulasi saja; butuh `snap:YYYY-MM-DD` harian. |
| **Analisis Harian** (`#/analyst`) | Laporan harian pasar & kualitas data. | Fakta pasar harian, pemeriksaan kualitas data, narasi EN/ID (non-AI saat Gemini diparkir), catatan agen. | `/api/analyst` (job harian `analyst`). | **Live** | Narasi Gemini diparkir pemilik sejak 17 Nov 2026 (`GEMINI_API_KEY` tidak dipasang); memakai teks berbasis aturan. |
| **Ringkasan Pagi** (`#/brief`) | Bacaan singkat setiap pagi (≥07:30 WIB). | Ringkasan pasar harian, agenda, dan edisi Senin berisi *Weekly Watchlist Digest* (T7); opsional kirim Telegram/Push. | `/api/brief` (job harian `brief`). | **Live** | Bagian watchlist/tanda `★` hanya ditampilkan untuk pemilik yang login (commit `119eb04`). |
| **Quant Lab** (`#/quant`) | Edukasi portofolio faktor akademis. | Simulasi faktor value & momentum long-short / long-only + filter Piotroski F-score di berbagai universe. | `/api/quant/factors`. | **Live** | Edukasi historis bulanan, bukan strategi siap pakai. |
| **Backtest** (`#/backtest`) | Menguji aturan beli/jual sederhana di data historis. | Editor aturan, eksekusi open hari berikutnya, biaya & lot, split paruh 1/2, simpan strategi tersinkron (`strategies`). | `/api/market/daily`. | **Live** | Tidak mensimulasikan slippage orderbook nyata. |

### Grup 6 — Ekonomi Indonesia (`nav.group.economy`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Makro Indonesia & SBN Ritel** (`#/macro`) | Memahami kondisi makro Indonesia & penawaran SBN Ritel. | Kartu SBN Ritel (ORI/SR/SBR/ST/SWR), 82 indikator dalam 8 kategori (termasuk inflasi BPS tabel 908, dana asing SEKI, Pink Sheet komoditas), Macro Pulse, z-score 10T, valuasi IHSG, jadwal FOMC. | `/api/macro/indonesia` (BI, BPS, OECD, BIS, World Bank, FRED), `/api/sbn/retail` (DJPPR). | **Live** | Imbal hasil SBN 10 tahun harian tidak tersedia gratis; API BIS sesekali 503 dari upstream. |
| **Radar Dapur** (`#/kitchen`) | Memantau 21 harga bahan pokok pasar tradisional di 34 provinsi. | Kartu "Minggu ini", peta globe Indonesia (`KitchenGlobe`) + pemutar bulanan, pemilih provinsi & kota, pola musiman/Lebaran, anomali harga + berita terkait, keranjang inflasi dapur pribadi, penjelasan pemicu (rupiah, El Niño, MBG, KDMP). | `/api/staples` (PIHPS Bank Indonesia, NOAA ONI, Google News). | **Live** | Riwayat penuh 2018 terisi bertahap lewat tick; tanggal hari besar/libur sekolah perlu diperbarui tiap tahun. |

### Grup 7 — Investasi Saya (`nav.group.mine`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Portofolio** (`#/portfolio/*`) | Buku catatan transaksi & analisis portofolio pribadi. | Tab: `summary`, `positions` (+ biaya transaksi F1 & **Impor CSV/Excel sekuritas B4**), `concentration` (T8), `journal` (T9), `income` (TWR, risiko, dividen, kalender), ditambah 3 tab baru: **Laporan tahunan (`annual`, B2)**, **Uji stres krisis (`stress`, B1)**, **Target & alokasi (`goals`, B5)**. | `localStorage` + sinkronisasi Firestore (`portfolio`, `dividends`, `journal`, `goldPrices`, `goals`), harga live & `/api/market/daily`. | **Live** *(B1, B2, B4, B5: sudah di-commit `62145d5`, live setelah deploy berikutnya)* | Harga emas fisik memakai buyback manual ≤30 hari (atau spot jika tidak ada); laporan tahunan tidak menghitung pajak. |
| **Simulasi Trading** (`#/paper`) | Latihan jual-beli dengan modal pura-pura Rp10 jt–1 M. | Order lot/biaya realistis, pembanding IHSG, tersinkron (`paper`). | Harga live (snapshot offline ditolak). | **Live** | Hanya simulasi edukasi. |
| **Simulator Nabung (DCA)** (`#/dca`) | Simulasi menabung rutin bulanan hingga 3 aset. | Pembelian hari bursa pertama tiap bulan, XIRR, drawdown, pembanding beli sekaligus. | `/api/market/daily`. | **Live** | Historis saja, bukan proyeksi masa depan. |
| **Watchlist** (`#/watchlist`) | Daftar pantauan cepat aset pilihan. | Daftar aset tersimpan tersinkron (`watchlist`) dengan harga & perubahan live. | Harga live + `watchlist`. | **Live** | — |

### Grup 8 — Pengaturan & Notifikasi (`nav.group.settings`)
| Halaman | Tujuan | Yang Dilihat Pengguna | Sumber Data | Status | Keterbatasan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Pengaturan** (`#/settings`) | Mengatur tampilan, bahasa, sinkronisasi, ekspor, dan kesehatan server. | Tema terang/gelap/sistem, bahasa EN/ID, format angka, mata uang crypto USD/IDR, kartu Sync, Ekspor/Impor seluruh data pribadi (T6), Kesegaran Data (`/api/freshness`, T3), Server Diagnostics (`/api/diagnostics`). | `/api/sync/*`, `/api/freshness`, `/api/diagnostics`. | **Live** | — |
| **Alert** (`#/alerts`) | Notifikasi harga, kalender, berita, SBN (F3), review jurnal (F4), gerak tak biasa (F7). | Daftar aturan alert tersinkron (`alerts`), jam tenang, uji web push, riwayat alert. | `/api/push/*`, `/api/alerts/history` + pengecekan lokal browser. | **Live** | Push saat aplikasi tertutup membutuhkan VAPID aktif & izin notifikasi perangkat. |
| **Profil Risiko** (`#/risk`) | Edukasi profil risiko investor. | Kuesioner, skor profil, contoh alokasi 5 instrumen (bisa disesuaikan), tersinkron (`riskResult`). | Lokal + sinkron `riskResult`. | **Live** | Edukasi saja, tanpa proyeksi keuntungan. |

### Pembaruan Tampilan — D1 Design Foundation
- **Status:** sudah di-commit `62145d5` (review Claude: aksen mode terang `#0369A1` + token `--on-accent`), live setelah deploy berikutnya.
- **Cakupan:** Menerapkan palet warna, tipografi (`JetBrains Mono` 700), kedalaman kartu, mesh hero, dan transisi ramah `prefers-reduced-motion` dari `docs/antigravity/design/mockup-v2.html` ke `src/index.css` dan `index.html` saja (`.terminal-root` tetap).

## 2. Kebutuhan Non-Fungsional
- **Responsif:** HP **375 px** tanpa scroll horizontal halaman (tabel lebar menggulir di dalam kartunya), PC **1440 px**, hingga layar 2K/4K (skala `rem` di `src/index.css`). Safe-area iPhone/Android (`viewport-fit=cover`, input ≥16 px di HP agar iOS tidak auto-zoom).
- **Aksesibilitas & tema:** Mode terang dan gelap terbaca jelas dengan target kontras WCAG AA (`≥ 4,5:1`), fokus keyboard `:focus-visible`, serta menghormati `prefers-reduced-motion`.
- **PWA & perilaku offline:** `public/manifest.webmanifest` + `public/sw.js` (hanya mode produksi). Salinan offline API diberi header `X-AssetRadar-Offline: 1` dan ditolak untuk harga live maupun order paper trading; endpoint terautentikasi (`/api/sync/`, `/api/push/`, `/api/alerts/`) tidak di-cache Service Worker dan dibersihkan saat logout (commit `521faad`).
- **Kecepatan muat:** Unduhan awal hanya memuat Radar & Detail Aset; halaman dan tab berat memakai `lazy()` + `<PageBoundary>`, kamus bahasa diunduh terpisah per bahasa aktif (`en`/`id`).

## Riwayat dokumen

| Waktu (WIB) | Perubahan | Oleh |
| :--- | :--- | :--- |
| 2026-12-30 23:05:00 WIB | Pembuatan PRD v1.0 mencakup seluruh grup menu `NAV_GROUPS`, status tugas B1–B6 & D1, serta kebutuhan non-fungsional (sumber: `Navigation.tsx`, `router.ts`, `CLAUDE.md`, `docs/tasks/2026-12-30-*`). | Antigravity (executor) |
| 2026-12-30 23:40:39 WIB | Review Claude: status B1–B6 & D1 menjadi "sudah di-commit 62145d5, live setelah deploy berikutnya". | Claude |
