# PERFORMANCE — LaporCepat (Sprint 11)

Pengukuran performa dilakukan **sebelum dan sesudah** optimasi rendering. Fitur aplikasi (login, autentikasi, secure storage) tidak diubah.

## 1. Cara memantau FPS / CPU / RAM

### A. Overlay `PerformanceMonitor` (development)
File: `components/PerformanceMonitor.tsx`

- Tampil otomatis saat `__DEV__` (sudah dipasang di `App.tsx`).
- Menampilkan **FPS** (perhitungan pakai `performance.now()` loop), estimasi **CPU** (dari frame time vs target 16.67 ms / 60 fps), dan **RAM** (`performance.memory.usedJSHeapSize`, hanya tersedia di web/build web; di emulator/device fisik menampilkan `n/a`).
- Tidak mengubah fungsionalitas aplikasi.

### B. Perf Monitor bawaan Expo / React Native (DevMenu)
1. Jalankan aplikasi di emulator atau device: `npx expo start --android` (atau `--ios`).
2. Buka **DevMenu** (shake device / `adb shell input keyevent 82` di Android).
3. Pilih **Show Perf Monitor** — menampilkan FPS, CPU, RAM native di layar.
4. Catat angka saat layar **Beranda**, **Riwayat**, dan **Peta** (berikut tabel baseline di bawah).

### C. React DevTools Profiler
1. Pasang ekstensi React Developer Tools di browser (jika menjalankan `--web`) atau gunakan Flipper/React DevTools desktop untuk mobile.
2. Rekam interaksi: buka layar, scroll daftar laporan, ubah status, navigasi antar screen.
3. Perhatikan komponen yang **re-render berulang** tanpa perubahan props/state.

## 2. Tabel baseline (isi manual saat demo)

| Metrik | Sebelum optimasi | Sesudah optimasi | Catatan |
|--------|------------------|------------------|---------|
| FPS (Beranda) | | | target ≥ 60 |
| FPS (Riwayat) | | | |
| FPS (Peta) | | | |
| CPU est. (%) | | | |
| RAM (MB) | | | web: `performance.memory` |
| Waktu muat laporan (ms) | | | mock delay 600 ms |
| Re-render saat tap filter chip | | | ideal: hanya kartu yang berubah |

> **Catatan:** Jangan mengarang angka. Isi kolom kosong setelah mengukur pada emulator/device fisik. Mode mock aktif (`API_BASE_URL = ''`), jadi latensi jaringan disimulasi oleh `delay()`.

## 3. Komponen yang sering re-render (identifikasi awal)

| Komponen | Masalah | Alasan |
|----------|---------|--------|
| `ReportList` (tiap kartu laporan) | Semua kartu render ulang saat salah satu berubah (status/diubah/hapus) | Tidak ada `React.memo` pada `ReportCard`; props inline object baru setiap render |
| `App` (`tambahLaporan`, `hapusLaporan`, `perbaruiStatus`, `muatLaporan`) | Fungsi baru setiap render → prop referensi baru ke semua screen anak | Tidak dibungkus `useCallback` |
| `HomeScreen` (`errMeta`) | Objek `errMeta` dibuat ulang setiap render | Dideklarasikan di dalam komponen |
| `AuthContext` (`value`) | `useMemo` sudah dipakai, baik | Tidak perlu ubah |

## 4. Langkah pengukuran manual (sebelum/sesudah)

1. Pastikan `API_BASE_URL = ''` (mock mode) agar hasil konsisten.
2. Buka DevMenu → **Show Perf Monitor**, catat FPS/CPU/RAM di layar Beranda.
3. Buka React DevTools Profiler, rekam:
   - Buka layar Beranda → lihat komponen mana saja yang mount.
   - Tap chip filter kategori → catat komponen yang re-render.
   - Ubah status laporan (tombol aksi cepat) → catat re-render.
   - Navigasi Beranda ↔ Riwayat ↔ Peta → catat apakah layar sebelumnya ikut re-render.
4. Terapkan optimasi (TASK 02).
5. Ulangi langkah 2–3, bandingkan dengan tabel di atas.

## 5. Referensi stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript.
- Tidak ada library pemantauan performa native ditambahkan (secara sengaja, untuk tetap ringan).
