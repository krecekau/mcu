# Ensiklopedia Interaktif Marvel Cinematic Universe (MCU)

Repositori web SPA statis (HTML/CSS/JS murni, **100% kompatibel dengan GitHub Pages**, hash routing `#/...`, path relatif, dan mode offline).

* **Tanggal batas verifikasi data**: 29 Desember 2026

* **Katalog**: 79 judul (Phase 1–7, termasuk *Avengers: Doomsday* Des 2026), 78 karakter (status terbarui ending *Doomsday* + 9 koreksi infobox MCU Wiki), 86 credit scenes, dan 36 teori/misteri lintas Phase 1–7.

* **Gambar**: Seluruh 78 pas foto karakter *in-costume* dan 79 poster judul menggunakan tautan langsung terverifikasi dari [Marvel Cinematic Universe Wiki (Fandom)](https://marvelcinematicuniverse.fandom.com/wiki/Marvel_Cinematic_Universe_Wiki) (`static.wikia.nocookie.net`). Tidak ada gambar AI.

## Struktur Folder

```
.
├── index.html                    # SPA utama (HTML/CSS/JS + fallback offline embedded)
├── README.md                     # Dokumentasi arsitektur & cara kontribusi
└── data/
    └── breakdowns/
        ├── index.json            # Manifest ringkas seluruh 79 judul & statistik riset
        ├── phase-1.json          # Breakdown & Easter Eggs Phase 1
        ├── phase-2.json          # Breakdown & Easter Eggs Phase 2
        ├── phase-3.json          # Breakdown & Easter Eggs Phase 3
        ├── phase-4.json          # Breakdown & Easter Eggs Phase 4
        ├── phase-5.json          # Breakdown & Easter Eggs Phase 5
        ├── phase-6.json          # Breakdown & Easter Eggs Phase 6
        ├── phase-7.json          # Breakdown & Easter Eggs Phase 7 (mendatang)
        └── running-gags.json     # Pola & running gag lintas film MCU


```

## Arsitektur Modular & Lazy Loading

* Pada protokol HTTP/HTTPS (seperti **GitHub Pages** atau server lokal), data breakdown per Phase dimuat secara *lazy* dari `./data/breakdowns/phase-{N}.json` dan disimpan sementara di cache memori (`bdPhaseCache`).

* Pada mode `file://` atau pratinjau sandbox yang membatasi `fetch()`, aplikasi otomatis memakai salinan data embedded (`MCU_BD_INDEX`, `MCU_BD_PHASES`, `MCU_RUNNING_GAGS`) sehingga seluruh fitur tetap berjalan tanpa error.

* Tidak ada *iframe* YouTube berat yang ditanam langsung — seluruh referensi video menggunakan tautan eksternal bersih (`rel="noopener noreferrer"`).

## Skema Data Item Breakdown

Setiap item di dalam `data/breakdowns/phase-{N}.json` mengikuti skema berikut:

```
{
  "id": "avengers-doomsday-01",
  "titleSlug": "avengers-doomsday",
  "kategori": "Detail Visual & Latar",
  "judulTemuan": "Helm Kang yang Terbelah di Kastil Doom",
  "lokasiAdegan": "Babak 1",
  "babak": "Babak 1",
  "deskripsi": "Ringkasan orisinal Bahasa Indonesia (hasil parafrase, bukan salinan mentah).",
  "keterkaitanKomik": { "seri": "Secret Wars", "issue": "#1", "tahun": 2015 },
  "referensiJudulLain": ["ant-man-and-the-wasp-quantumania"],
  "statusVerifikasi": "Temuan Breakdown Terverifikasi",
  "isSpoiler": true,
  "sumber": [
    { "name": "ScreenCrush (YouTube Breakdown)", "url": "https://www.youtube.com/watch?v=mksIzpS1aHI" }
  ],
  "tags": ["detail", "visual", "latar"]
}


```

### Label Verifikasi (Anti-Halusinasi)

* `Terkonfirmasi Resmi / Kreator`: Dikonfirmasi sutradara, penulis, studio, atau jelas terlihat secara eksplisit.

* `Temuan Breakdown Terverifikasi`: Terlihat jelas di layar dan dibahas oleh sumber breakdown kredibel.

* `Interpretasi / Teori Breakdown`: Analisis simbolik atau teori breakdown yang belum dikonfirmasi Marvel.

Judul yang belum selesai diriset ditandai jujur dengan `statusRiset: "terbatas"` (bukan diisi tebakan).

## Cara Menambah Easter Egg / Rilis Baru

1. Buka file `data/breakdowns/phase-{N}.json` sesuai Phase film/serial terkait.

2. Tambahkan objek item baru pada array `titles[slug].items` menggunakan skema di atas dan pastikan `titleSlug` cocok dengan `slug` di katalog utama.

3. Perbarui `totalItems`, `titlesWithBreakdown`, dan `categoryCounts` di `data/breakdowns/index.json`.

4. (Opsional untuk mode `file://`) Sinkronkan ulang salinan embedded JS bila aplikasi dibuka langsung tanpa server HTTP.

## Sumber Breakdown yang Direkomendasikan

* **New Rockstars**, **ScreenCrush**, **Heavy Spoilers** (kanal breakdown mendalam)

* **IGN**, **GamesRadar**, **Den of Geek**, **Nerdist**, **The Sacred Timeline**

* **Marvel.com** & **Marvel Cinematic Universe Wiki (Fandom)**

## Fitur Utama Breakdown & Easter Eggs

* **Hub Utama (`#/breakdown`)**: Statistik dinamis, grafik batang distribusi kategori SVG ringan, filter multi-kriteria (Phase, kategori, status verifikasi, referensi komik, sumber, status spoiler, status riset), mode tampilan *Grid Per Film/Serial* vs *Jelajah Semua Temuan* (pagination), dan panel *Running Gags & Pola Khas MCU*.

* **Halaman Per Judul (`#/breakdown/:slug`)**: Breadcrumb, navigasi `← Lihat Info Utama Film`, toggle *Urut Kategori* vs *Urut Kronologi Adegan*, checklist *"Sudah dicek"* tersimpan di `localStorage`, kepatuhan penuh pada toggle *Bebas Spoiler*, serta panel *Referensi Komik & Sumber*.

* **Integrasi Detail Judul (`#/judul/:slug`)**: Tab `Breakdown & Easter Eggs` dengan ringkasan kategori, sorotan temuan, dan tombol langsung ke halaman breakdown lengkap.

* **Navigasi Keyboard**: Tekan `Escape` untuk menutup modal reset, drawer mobile, atau dropdown pencarian global.

## Fitur Tambahan Terbaru

* **Globe 3D Interaktif Battleworld (`#/battleworld`)**: Dibangun murni dengan HTML5 Canvas 3D projection (tanpa library eksternal) menampilkan 14 domain/wilayah dari [Multiverse Atlas](https://multiverseatlas.app/secret-wars-movie-map/) (12 wilayah permukaan + 2 wilayah luar orbit: *Valhalla* & *Quantum Realm*). Mendukung drag/touch rotate, wheel zoom, *pinch-to-zoom* dua jari, pencarian cepat domain, filter status, `roundRect` fallback browser lawas, pembersihan event listener otomatis, dan kepatuhan penuh pada toggle *Bebas Spoiler*.

* **Pusat Teori & Misteri (`#/teori`)**: 36 entri terverifikasi yang dikelompokkan rapi dari Phase 1 hingga Phase 7 (23 Masih Menggantung, 10 Terbukti/Kanon, 3 Terbantahkan/Retcon) dengan statistik ringkas di bagian atas.

* **Export / Import Progres JSON (`#/tentang`)**: Cadangkan dan pulihkan daftar *Sudah Ditonton*, checklist *Sudah dicek Easter Egg*, serta preferensi *Bebas Spoiler* lintas perangkat.

* **Tombol Kembali ke Atas**: Tersedia di halaman panjang (`#/teori`, `#/breakdown`, `#/battleworld`, `#/karakter`, `#/katalog`).

## Kompatibilitas GitHub Pages

Seluruh path menggunakan referensi relatif (`./data/breakdowns/...`), routing berbasis hash (`#/...`), tanpa proses build backend maupun API key. Cukup dorong seluruh isi folder ini ke branch GitHub Pages (`main` atau `gh-pages`).