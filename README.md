# Dashboard Asesmen Bakat Murid (ABM)

Halaman statis untuk menampilkan hasil tabulasi bakat ABM per wilayah, jenis sekolah, jenis kelamin, dan sekolah. Tidak memerlukan database atau backend: semua grafik membaca file JSON di folder `data/`.

> Isi `data/` saat ini adalah **data simulasi** (27.413 siswa) untuk uji tampilan. Ganti dengan data asli sebelum dipublikasikan.

## Struktur

```
abm-dashboard/
├── index.html              # halaman dashboard
├── assets/
│   ├── style.css
│   └── app.js              # logika filter dan grafik (Highcharts)
├── data/                   # dihasilkan oleh tools/buat_data_dashboard.ipynb
│   ├── meta.json           # tahun, daftar subtes, daftar provinsi dan kab/kota
│   ├── nasional.json
│   ├── provinsi.json       # semua baris provinsi, untuk peta
│   ├── wilayah/<provinsi>.json
│   └── sekolah/<provinsi>.json
└── tools/
    └── buat_data_dashboard.ipynb
```

## Isi dashboard

| Bagian | Sumber tabulasi |
| --- | --- |
| Kartu peserta dan sekolah | `tab_ringkasan` |
| Donat sekolah (SMA/SMK/MA) dan peserta (L/P) | `tab_ringkasan` |
| Partisipasi per jenjang menurut status dan jenis kelamin | `tab_ringkasan` |
| Peta Indonesia: rerata skor per subtes atau bakat paling menonjol per provinsi (klik provinsi untuk memilihnya) | `tab_ringkasan`, `tab_subtes` (lewat `data/provinsi.json`) |
| Rerata skor per jenjang, dengan penanda rerata nasional | `tab_subtes` |
| Tabel tingkat bakat nasional (pembanding tetap, tidak ikut filter) dan batang bertumpuk untuk wilayah terpilih | `tab_subtes` |
| Bakat paling menonjol | `tab_subtes` (`pct_menonjol`) |
| Boxplot disparitas (sampai kab/kota) | `tab_sebaran` |
| Halaman sekolah (dipilih dari dropdown) | `tab_ringkasan_sekolah`, `tab_subtes_sekolah` |

Filter: Provinsi → Kabupaten/Kota → Jenis sekolah → Jenis kelamin → Sekolah. Baris dengan peserta kurang dari 30 diberi peringatan.

## Memperbarui data

1. Jalankan notebook tabulasi (v2) sampai selesai, sehingga folder `2- Hasil Tabulasi` berisi `tab_ringkasan`, `tab_subtes`, `tab_sebaran`, `tab_ringkasan_sekolah`, `tab_subtes_sekolah`.
2. Buka `tools/buat_data_dashboard.ipynb` di Colab, sesuaikan `DIR_HASIL` dan `DIR_DATA`, lalu jalankan semua sel. Sel terakhir membuat `data_dashboard.zip`.
3. Ganti seluruh isi folder `data/` di repo dengan isi ZIP tersebut, lalu commit.

## Menjalankan di komputer sendiri

Halaman memuat JSON dengan `fetch`, jadi harus dibuka lewat server web (bukan dengan klik ganda `index.html`):

```bash
cd abm-dashboard
python -m http.server 8000
# buka http://localhost:8000
```

## Publikasi

- Bisa langsung di-host di server web mana pun (Nginx/Apache milik kantor) atau GitHub Pages / GitLab Pages: cukup unggah seluruh folder.
- Aktifkan kompresi gzip/brotli untuk file `.json` di server; ukuran file sekolah per provinsi bisa beberapa MB pada data asli dan mengecil sekitar 80% setelah dikompresi.
- Peta memakai `modules/map.js` dan batas provinsi dari paket `@highcharts/map-collection` (berkas `countries/id/id-all.topo.json`), juga dari jsDelivr. Peta ini memuat 34 provinsi lama, sehingga empat provinsi pemekaran Papua (Papua Selatan, Papua Tengah, Papua Pegunungan, Papua Barat Daya) ditampilkan bergabung dengan provinsi induknya; angka gabungannya dihitung berbobot jumlah peserta. Bila nama provinsi di data berbeda penulisan, tambahkan padanannya di konstanta `KODE_PETA` di `assets/app.js`.
- Grafik memakai **Highcharts** dari CDN jsDelivr. Highcharts gratis untuk penggunaan non-komersial tertentu; untuk situs instansi, pastikan lisensinya sesuai (dashboard BPPP yang ada sudah memakai Highcharts). Bila server tidak boleh memuat CDN, unduh `highcharts.js`, `highcharts-more.js`, dan `modules/accessibility.js` ke `assets/vendor/` lalu ubah tag `<script>` di `index.html` (termasuk `modules/map.js`) serta `PETA_URL` di `assets/app.js`.
- Sebelum publikasi, pastikan kebijakan data mengizinkan hasil per sekolah ditampilkan publik. Bila tidak, jalankan notebook tanpa file sekolah (hapus atau pindahkan `tab_*_sekolah`); dropdown sekolah otomatis nonaktif.
