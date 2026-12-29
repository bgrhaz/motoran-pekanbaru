# Motoran Pekanbaru — Local Three.js Edition

Game berkendara Kota Pekanbaru berbasis Three.js. Versi ini tidak mengambil Three.js atau font dari CDN saat game dibuka.

## Persyaratan

- Node.js 18 atau lebih baru (disarankan versi LTS).
- Browser modern dengan dukungan WebGL.

## Instalasi pertama kali

Buka Terminal / PowerShell di folder proyek (`motoran`), lalu jalankan:

```bash
npm install
```

Perintah ini mengunduh dependensi ke folder `node_modules` di komputer Anda. Three.js dipasang dengan versi tetap `0.160.0`, bukan diambil dari CDN pada saat game dimainkan. Instalasi pertama membutuhkan koneksi internet untuk mengambil paket npm.

## Menjalankan untuk pengembangan

```bash
npm run dev
```

Buka alamat lokal yang ditampilkan Vite (biasanya `http://localhost:5173`).

## Membuat versi untuk dipasarkan / hosting

```bash
npm run build
```

Vite menghasilkan folder `dist/`. Berkas Three.js dan modul game dibundel ke aset lokal di dalam folder tersebut. Unggah **isi folder `dist/`** ke hosting web Anda; jangan hanya mengunggah folder proyek mentah atau `node_modules`. Setelah hasil build diunggah, pengguna tidak perlu mengambil Three.js dari CDN.

Untuk mengecek hasil build di komputer:

```bash
npm run preview
```

## Catatan konektivitas

- Saat `npm install`, koneksi internet diperlukan satu kali untuk mengunduh paket npm (kecuali paket sudah tersedia di cache npm).
- Saat menjalankan hasil build `dist/`, Three.js tidak membutuhkan CDN.
- Game ini tidak memuat Google Fonts dari internet; tampilan menggunakan font sistem agar tidak ada permintaan font eksternal.
- Jika game kelak ditambahkan musik, peta, analitik, iklan, atau API pihak ketiga, periksa lagi apakah layanan tambahan tersebut memerlukan internet.

## Kontrol

| Tombol | Fungsi |
| --- | --- |
| W / ↑ | Gas |
| S / ↓ | Mundur |
| A / ← | Belok kiri |
| D / → | Belok kanan |
| Space | Rem |
| H | Klakson |
| C | Ganti kamera (kejar / kokpit / samping) |
| T | Ganti waktu (sore / siang / malam) |
| R | Aktifkan / nonaktifkan hujan |
| M | Musik |
| Q | Ganti kualitas grafis |
| E | Isi bensin saat berhenti di dekat SPBU |
| Esc | Jeda / lanjutkan |

Kontrol layar sentuh tersedia pada perangkat dengan layar kecil.

## Perbaikan pada versi ini

- Memasukkan objek motor pemain dan seluruh kendaraan lalu lintas ke dalam `scene` agar benar-benar dirender.
- Memindahkan resolusi modul Three.js dari import map CDN ke dependensi npm lokal.
- Build produksi membundel Three.js secara lokal ke folder `dist/`.
- Menghapus Google Fonts eksternal agar UI tidak meminta font dari CDN.


## Deploy ke GitHub Pages

Repository yang digunakan: `bgrhaz/motoran-pekanbaru`. Konfigurasi Vite sudah memakai `base: '/motoran-pekanbaru/'` dan workflow otomatis tersedia di `.github/workflows/deploy.yml`.

1. Buat repository Public bernama `motoran-pekanbaru` di akun GitHub `bgrhaz`.
2. Upload seluruh isi folder proyek ini ke root repository (termasuk folder tersembunyi `.github`). Jangan upload `node_modules` atau `dist`.
3. Pastikan branch utama bernama `main`.
4. Buka Settings → Pages, lalu pada Build and deployment → Source pilih **GitHub Actions**.
5. Buka tab Actions. Workflow **Deploy Motoran Pekanbaru to GitHub Pages** akan berjalan otomatis setelah push ke `main`; bisa juga dijalankan melalui Run workflow.
6. Setelah status workflow hijau, game tersedia di `https://bgrhaz.github.io/motoran-pekanbaru/`.

Workflow menginstal paket, menjalankan `npm run build`, lalu menerbitkan folder `dist`. Setiap push ke `main` akan memicu deployment baru.


## Gameplay tambahan

Mode permainan kini memiliki dua pilihan: **Mode Misi** dan **Jelajah Bebas**. Mode misi berisi empat pengantaran menuju area Tugu Zapin, Masjid Agung An-Nur, Perpustakaan Soeman H.S., dan Jembatan Siak. Ikuti penanda emas pada minimap dan perlambat kendaraan ketika tiba di tujuan untuk menerima hadiah.

- Hadiah misi menambah saldo uang pemain.
- Bensin berkurang sesuai jarak berkendara dan gas yang digunakan.
- Tiga SPBU tersedia di area kota; berhenti di dekat pompa dan tekan **E** atau tombol isi bensin.
- Menabrak kendaraan lalu lintas akan dikenai biaya perbaikan.
- Saldo, bensin, progres misi, dan odometer disimpan di browser menggunakan `localStorage`.
- Data progres tersimpan pada browser/perangkat yang sama; tidak tersinkron antarperangkat atau antarbrowser.

Untuk memulai, pilih **Mulai Mode Misi** atau **Jelajah Bebas** pada layar awal.
