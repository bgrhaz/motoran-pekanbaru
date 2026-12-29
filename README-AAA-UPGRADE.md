# Motoran Pekanbaru — AAA Visual Upgrade (PBR Foundation)

## Fokus perubahan
- Procedural PBR maps lokal untuk asphalt, concrete, plaster, roof, rubber, metal, dan wood.
- Setiap material memiliki albedo, roughness, dan tangent-space normal map yang dibangun dari height field.
- Texture memakai mipmap, trilinear filtering, anisotropic filtering, dan RepeatWrapping.
- Material standar diberi environment response yang lebih kuat.
- Preset kualitas awal dinaikkan ke Ultra/AAA (quality = 2), dengan render target hingga 2x device pixel ratio dan shadow map 4096 pada perangkat yang mendukung.
- Three.js tetap dependency lokal melalui npm. Vite base path dan workflow Pages dipertahankan.

## Menjalankan di Windows
```bash
npm install
npm run dev
```

Build produksi:
```bash
npm run build
npm run preview
```

## Catatan performa
Preset AAA mengutamakan kualitas, sehingga GPU dan VRAM akan bekerja lebih berat. Pada laptop RTX 3050 6 GB, hasil aktual tetap bergantung pada resolusi layar, browser, temperatur, dan scene. Jika FPS turun, gunakan tombol `Q` di game untuk berpindah preset kualitas.

## Status verifikasi
- Pemeriksaan sintaks JavaScript (`node --check`) dilakukan pada modul yang diubah.
- Build Vite belum dapat diverifikasi di lingkungan pengerjaan karena instalasi dependency tidak menyediakan paket optional Rollup untuk Linux (`@rollup/rollup-linux-x64-gnu`). Jalankan `npm install` di Windows sebelum build.
- Belum dilakukan pengujian visual interaktif di browser. Karena itu, hasil akhir perlu diuji pada perangkat target.

## Batasan tahap ini
Ini merupakan peningkatan fondasi material dan kualitas rendering, bukan klaim setara GTA V. Untuk lompatan visual berikutnya, proyek memerlukan aset 3D berkualitas tinggi (motor, manusia, gedung landmark), tekstur PBR authored/scan berkualitas, refleksi yang lebih akurat, serta optimasi LOD dan streaming aset.
