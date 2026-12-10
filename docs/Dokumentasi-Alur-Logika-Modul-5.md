# Dokumentasi Alur Logika Kode — LaporCepat (Modul 5: Device Access)

**Nama Proyek:** LaporCepat — Aplikasi Pelaporan Fasilitas Umum  
**Framework:** React Native + Expo SDK 58 (Expo Router & TypeScript)  
**Topik:** Integrasi Native Device Access (`expo-location`, `expo-camera`, `expo-document-picker`, `expo-haptics`, `expo-clipboard`, `expo-local-authentication`, `expo-notifications`)

---

## 1. Pendahuluan & Arsitektur Umum

Aplikasi **LaporCepat** memanfaatkan antarmuka native perangkat melalui modul resmi Expo SDK agar pengguna dapat mengambil lokasi GPS secara akurat, memotret bukti kerusakan dengan kamera, melampirkan berkas dokumen, menerima umpan balik getar (haptics), serta menyalin token sesi ke clipboard perangkat.

Seluruh kode sumber ditempatkan di dalam `src/` dengan pemisahan tanggung jawab:
- `src/app/` — routing berbasis berkas menggunakan **Expo Router** (`_layout.tsx`, `index.tsx`, `home.tsx`, `buat.tsx`, `peta.tsx`, `riwayat.tsx`, `profil.tsx`, `gps.tsx`, `notification.tsx`, `todo.tsx`).
- `src/screens/` — tampilan utama dan logika interaksi per layar.
- `src/components/` — komponen reusable termasuk modal kamera (`CameraSheet.tsx`) dan pemilih peta (`MapPickerModal.tsx`).
- `src/context/` — manajemen state global (`auth-context.tsx` dan `laporan-context.tsx`).
- `src/services/` — komunikasi API, autentikasi Supabase, dan layanan notifikasi.

---

## 2. Alur Logika `expo-location` (Lokasi / GPS)

### Lokasi Implementasi
- `src/screens/GpsScreen.tsx`
- `src/components/MapPickerModal.tsx`
- `src/screens/BuatLaporanScreen.tsx`

### Alur Eksekusi (`getLocation`)
1. Pengguna menekan tombol **Ambil Lokasi Saya** (di `GpsScreen`) atau membuka **Pilih titik di Peta** (di `BuatLaporanScreen`).
2. Aplikasi memanggil `Location.requestForegroundPermissionsAsync()` secara asinkron (`await`).
3. **Pemeriksaan Izin (`PermissionStatus`):**
   - Jika `permission.status !== 'granted'`, aplikasi menampilkan peringatan (`Alert`) dan menghentikan proses tanpa crash.
   - Jika `permission.status === 'granted'`, aplikasi memanggil `Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })` untuk menghemat baterai.
4. Data `Location.LocationObject` disimpan ke state `position` (bernilai awal `null`).
5. Koordinat `latitude` dan `longitude` diteruskan ke `Location.reverseGeocodeAsync()` untuk mendapatkan alamat jalan/kecamatan/kota (dibungkus `try/catch` agar tetap aman jika geocoding gagal).
6. **Conditional Rendering:** informasi `Latitude`, `Longitude`, `Accuracy`, dan pin peta hanya dirender ketika `position !== null`.

```
[Tekan Ambil Lokasi]
        │
        ▼
requestForegroundPermissionsAsync()
        │
   ┌────┴────┐
denied     granted
   │         │
   ▼         ▼
Alert     getCurrentPositionAsync(Balanced)
Izin          │
              ▼
          Simpan ke state `position`
              │
              ▼
          reverseGeocodeAsync() ──► Tampilkan Koordinat & Pin Peta
```

---

## 3. Alur Logika `expo-camera` (Kamera & Foto Bukti)

### Lokasi Implementasi
- `src/components/CameraSheet.tsx`
- `src/screens/BuatLaporanScreen.tsx`

### Alur Eksekusi (`useCameraPermissions` & `CameraView`)
1. Saat `CameraSheet` dibuka (`visible === true`), hook `useCameraPermissions()` memeriksa status izin kamera.
2. **Conditional Rendering berdasarkan Status Izin:**
   - `permission == null` → menampilkan `ActivityIndicator` (*Memeriksa izin kamera…*).
   - `!permission.granted` → menampilkan layar penjelasan izin beserta tombol **Izinkan Kamera** (`onPress={requestPermission}`).
   - `permission.granted` → menampilkan `<CameraView style={{ flex: 1 }} facing={facing} flash={flash} />`.
3. **Kontrol Kamera:**
   - **Balik Kamera:** mengubah state `facing` antara `'back'` dan `'front'` disertai umpan balik getar `Haptics.selectionAsync()`.
   - **Lampu Kilat (Flash):** mengubah state `flash` antara `'off'` dan `'on'`.
   - **Ambil Foto (`ambil`):** memicu `Haptics.impactAsync(Medium)` lalu memanggil `camera.current.takePictureAsync({ quality: 0.7, skipProcessing: true })`.
4. **Preview & Konfirmasi:**
   - Jika foto berhasil diambil, state `hasil` terisi `{ uri, takenAt }` dan layar beralih ke mode pratinjau.
   - Pengguna dapat menekan **Ambil Ulang** (`setHasil(null)`) atau **Gunakan Foto** (`onConfirm(hasil)` ke `BuatLaporanScreen`).

```
[Buka CameraSheet]
        │
        ▼
useCameraPermissions()
   ├── null ────────► Loading Indicator
   ├── !granted ────► Tombol "Izinkan Kamera" (requestPermission)
   └── granted ─────► <CameraView facing={facing} flash={flash} />
                            │
                    [Tekan Shutter]
                            │
                            ▼
                Haptics + takePictureAsync()
                            │
                            ▼
                Preview Foto (Ambil Ulang / Gunakan Foto)
```

---

## 4. Alur Logika `expo-document-picker` (Lampiran Dokumen)

### Lokasi Implementasi
- `src/screens/BuatLaporanScreen.tsx`

### Alur Eksekusi (`pilihDokumen`)
1. Pada formulir **Buat Laporan**, pengguna menekan kartu **Lampirkan Dokumen**.
2. Aplikasi memanggil `DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false })` tanpa memerlukan dialog izin runtime tambahan.
3. **Penanganan `DocumentPickerResult` (Union Type):**
   - Jika `result.canceled === true` (`DocumentPickerCanceledResult`), state `dokumen` tidak berubah dan aplikasi tetap berjalan normal.
   - Jika `!result.canceled && result.assets.length > 0` (`DocumentPickerSuccessResult`), aplikasi mengambil `result.assets[0]` bertipe `DocumentPickerAsset`, menyimpannya ke state `dokumen`, memicu `Haptics.impactAsync(Light)`, dan menampilkan toast konfirmasi.
4. **Tampilan UI & Penghapusan:**
   - Ketika `dokumen !== null`, UI menampilkan nama berkas (`dokumen.name`), ukuran dalam KB (`dokumen.size / 1024`), tipe MIME (`dokumen.mimeType`), serta tombol hapus (`setDokumen(null)`).
   - Saat laporan dikirim (`kirim`), informasi nama lampiran ikut disertakan ke dalam deskripsi laporan.

```
[Tekan Lampirkan Dokumen]
        │
        ▼
DocumentPicker.getDocumentAsync({ multiple: false })
        │
   ┌────┴────────────┐
canceled          !canceled
   │                 │
   ▼                 ▼
Tidak ada        Ambil result.assets[0] (DocumentPickerAsset)
perubahan            │
                     ▼
                 Simpan ke state `dokumen` + Haptics + Toast
```

---

## 5. Alur Logika Device Access Tambahan (`expo-haptics` & `expo-clipboard`)

### A. Umpan Balik Taktil (`expo-haptics`)
- **Lokasi:** `src/screens/BuatLaporanScreen.tsx`, `src/components/CameraSheet.tsx`, `src/screens/ProfilScreen.tsx`.
- **Alur:**
  - `Haptics.impactAsync(Light/Medium)` dipanggil saat mengambil foto kamera atau berhasil memilih dokumen.
  - `Haptics.selectionAsync()` dipanggil saat mengganti kamera depan/belakang.
  - `Haptics.notificationAsync(Success / Warning / Error)` dipanggil saat validasi form gagal, laporan berhasil dikirim, atau token berhasil disalin.
  - Seluruh pemanggilan dibungkus `.catch(() => {})` agar tetap aman di platform Web yang tidak memiliki motor getar.

### B. Salin Token Nyata (`expo-clipboard`)
- **Lokasi:** `src/screens/ProfilScreen.tsx`
- **Alur:**
  1. Pada bagian **Sesi & Token**, pengguna membuka tampilan **JWT Access Token**.
  2. Ketika tombol salin ditekan, aplikasi memanggil `await Clipboard.setStringAsync(token)`.
  3. Setelah tersalin ke clipboard sistem, aplikasi memicu `Haptics.notificationAsync(Success)` dan menampilkan notifikasi konfirmasi kepada pengguna.

---

## 6. Alur Logika Device Access Pendukung Lainnya

1. **Autentikasi Biometrik (`expo-local-authentication` + `expo-secure-store`)**
   - Di `src/services/authService.ts` dan `src/screens/ProfilScreen.tsx`, aplikasi memeriksa ketersediaan sensor sidik jari/wajah (`hasHardwareAsync()` & `isEnrolledAsync()`), lalu menyimpan kredensial sesi terenkripsi di SecureStore jika pengguna mengaktifkan login biometrik.
2. **Notifikasi Lokal & Push (`expo-notifications`)**
   - Di `src/services/notificationService.ts` dan `src/screens/NotificationScreen.tsx`, aplikasi meminta izin notifikasi, mengambil `ExpoPushToken`, serta menangani respons ketukan notifikasi untuk mengarahkan pengguna ke halaman tujuan (`/riwayat` atau `/home`).

---

## 7. Penanganan Error & Pengujian Skenario

| Fitur | Kondisi Uji | Perilaku yang Diharapkan |
| :--- | :--- | :--- |
| **Location / GPS** | Izin ditolak user | Menampilkan alert izin ditolak, state `position` tetap `null`, aplikasi tidak crash. |
| **Camera** | Izin belum diberikan | Menampilkan tombol *Izinkan Kamera* dan opsi *Nanti saja*. |
| **Camera** | Ganti kamera depan/belakang | State `facing` berganti mulus + getaran `selectionAsync`. |
| **Document Picker** | User menekan Batal (Cancel) | `result.canceled === true`, state `dokumen` tidak berubah. |
| **Document Picker** | User memilih file | Nama file, ukuran KB, dan `mimeType` tampil di kartu lampiran. |
| **Clipboard & Haptics** | Dijalankan di Web | Tidak melempar error unhandled karena ditangani aman oleh Expo Web / `.catch()`. |
