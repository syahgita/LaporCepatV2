# Panduan fitur tambahan LaporCepat

## 1. Todo List Async (Week 8)

Menu Profil > Fitur Praktikum > Todo List Async. Screen `screens/TodoScreen.tsx` memakai `fetch`, `async/await`, `useEffect`, `useState`, `ActivityIndicator`, `try/catch`, dan endpoint JSONPlaceholder:
- GET `/todos?_limit=10`
- POST `/todos`
- PATCH `/todos/{id}`

JSONPlaceholder hanya menyimulasikan POST/PATCH. Perubahan hanya diperbarui pada state aplikasi dan tidak permanen di server.

## 2. GPS dan peta

Menu Profil > Fitur Praktikum > Lokasi GPS. Aplikasi meminta izin foreground, mengambil koordinat dan accuracy, melakukan reverse geocoding, lalu menampilkan marker lokasi pada peta OpenStreetMap/Leaflet yang sudah digunakan LaporCepat.

Optimasi baterai saat ini menggunakan lokasi sekali ambil (bukan tracking terus-menerus) dengan `Accuracy.Balanced`; tidak ada listener yang dibiarkan berjalan setelah pembacaan selesai. Geofencing/background location belum diaktifkan.

## 3. Push Notification

Menu Profil > Fitur Praktikum > Push Notification. Aplikasi meminta izin dan membuat Expo Push Token pada perangkat fisik. Listener respons notifikasi membaca `data.screen` untuk navigasi. Tombol demo mengirim notifikasi lokal.

Untuk push dari server, backend perlu menyimpan token dan mengirim request ke Expo Push API. Token belum dikirim otomatis ke backend karena URL dan kontrak endpoint backend belum tersedia.

## 4. Authentication

- Secure token storage: Expo SecureStore dipakai untuk penyimpanan sesi Supabase pada Android/iOS.
- Supabase Auth: AuthContext mendukung sign up, sign in, dan sign out jika konfigurasi Supabase tersedia.
- Global AuthContext: user, token, loading, dan isAuthenticated tersedia melalui `useAuth()`.
- Real-time session: `onAuthStateChange` memperbarui state ketika sesi berubah.
- Route protection: Root hanya menampilkan layar aplikasi setelah user terautentikasi; tanpa user, aplikasi menampilkan Login/Register.

### Mengaktifkan Supabase

1. Buat project di Supabase.
2. Salin `.env.example` menjadi `.env`.
3. Isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` dari Supabase Dashboard > Project Settings > API.
4. Jalankan `npm install`, lalu `eas project:init` agar project memiliki EAS Project ID.
5. Jalankan `npx expo start -c`.
6. Pastikan Email provider aktif pada Authentication > Providers. Jika konfirmasi email aktif, pengguna harus memverifikasi email sebelum dapat login.

Jika variabel Supabase kosong, aplikasi tetap menggunakan autentikasi mock lokal bawaan project. Jangan pernah memasukkan `service_role` key ke aplikasi mobile.

## 5. Instalasi paket baru

Jalankan dari folder project:

```bash
npx expo install expo-location expo-notifications expo-constants
npm install @supabase/supabase-js
npx expo start -c
```

Push notification dan GPS perlu diuji pada perangkat fisik. Pada Android SDK 53 ke atas, remote push notification tidak tersedia di Expo Go; gunakan development build (`eas build --profile development --platform android`) untuk menguji push sungguhan. Notifikasi lokal tetap dapat diuji di Expo Go.
