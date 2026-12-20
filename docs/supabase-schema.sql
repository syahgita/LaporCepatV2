-- ============================================================
-- LaporCepatV2 — Skema Tabel & Row Level Security (RLS) 3 Role
-- Role: 'admin', 'user', 'teknisi'
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

-- 1. Buat tabel laporan (termasuk kolom pengajuan pembatalan)
CREATE TABLE IF NOT EXISTS public.laporan (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL DEFAULT auth.uid(),
  judul TEXT NOT NULL,
  lokasi TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Dilaporkan',
  emoji TEXT NOT NULL DEFAULT '🕳️',
  deskripsi TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  foto TEXT,
  cancel_reason TEXT,
  cancel_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Pastikan kolom baru & constraint status tetap terpasang jika tabel sudah ada sebelumnya
ALTER TABLE public.laporan ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE public.laporan ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
ALTER TABLE public.laporan ADD COLUMN IF NOT EXISTS foto TEXT;
ALTER TABLE public.laporan ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
ALTER TABLE public.laporan ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ;
ALTER TABLE public.laporan DROP CONSTRAINT IF EXISTS laporan_status_check;
ALTER TABLE public.laporan ADD CONSTRAINT laporan_status_check
  CHECK (status IN ('Dilaporkan', 'Diverifikasi', 'Dikerjakan', 'Selesai', 'Ditolak', 'Dibatalkan'));

-- 2. Fungsi helper membaca role dari JWT (default 'user')
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE(
    auth.jwt() -> 'app_metadata' ->> 'role',
    auth.jwt() -> 'user_metadata' ->> 'role',
    'user'
  );
$$;

-- 3. Aktifkan Row Level Security (RLS)
ALTER TABLE public.laporan ENABLE ROW LEVEL SECURITY;

-- Hapus policy lama jika ada
DROP POLICY IF EXISTS "User hanya bisa melihat laporan miliknya" ON public.laporan;
DROP POLICY IF EXISTS "User hanya bisa membuat laporan atas namanya sendiri" ON public.laporan;
DROP POLICY IF EXISTS "User hanya bisa mengubah laporan miliknya" ON public.laporan;
DROP POLICY IF EXISTS "User hanya bisa menghapus laporan miliknya" ON public.laporan;
DROP POLICY IF EXISTS "Baca laporan sesuai role" ON public.laporan;
DROP POLICY IF EXISTS "User dan admin bisa membuat laporan" ON public.laporan;
DROP POLICY IF EXISTS "Update laporan sesuai role" ON public.laporan;
DROP POLICY IF EXISTS "Hanya admin yang bisa menghapus laporan" ON public.laporan;

-- 4. Kebijakan SELECT (Baca):
-- - admin & user: bisa melihat semua laporan dari semua user
-- - teknisi: hanya bisa melihat laporan yang sudah diverifikasi admin ('Diverifikasi', 'Dikerjakan', 'Selesai')
CREATE POLICY "Baca laporan sesuai role"
  ON public.laporan
  FOR SELECT
  USING (
    public.current_user_role() IN ('admin', 'user')
    OR (
      public.current_user_role() = 'teknisi'
      AND status IN ('Diverifikasi', 'Dikerjakan', 'Selesai')
    )
  );

-- 5. Kebijakan INSERT (Buat):
-- - admin & user: bisa membuat laporan (teknisi tidak bisa)
CREATE POLICY "User dan admin bisa membuat laporan"
  ON public.laporan
  FOR INSERT
  WITH CHECK (
    public.current_user_role() IN ('admin', 'user')
    AND auth.uid() = user_id
  );

-- 6. Kebijakan UPDATE (Ubah / Klaim / Ajukan Batal):
-- - admin: akses penuh mengubah laporan apa pun
-- - teknisi: hanya bisa mengklaim / menyelesaikan laporan terverifikasi
-- - user: hanya bisa mengajukan alasan pembatalan pada laporannya sendiri (status tidak boleh diubah user)
CREATE POLICY "Update laporan sesuai role"
  ON public.laporan
  FOR UPDATE
  USING (
    public.current_user_role() = 'admin'
    OR (
      public.current_user_role() = 'teknisi'
      AND status IN ('Diverifikasi', 'Dikerjakan', 'Selesai')
    )
    OR (
      public.current_user_role() = 'user'
      AND auth.uid() = user_id
      AND status = 'Dilaporkan'
    )
  )
  WITH CHECK (
    public.current_user_role() = 'admin'
    OR (
      public.current_user_role() = 'teknisi'
      AND status IN ('Diverifikasi', 'Dikerjakan', 'Selesai')
    )
    OR (
      public.current_user_role() = 'user'
      AND auth.uid() = user_id
    )
  );

-- 7. Kebijakan DELETE (Hapus):
-- - Hanya admin yang bisa menghapus laporan secara langsung
CREATE POLICY "Hanya admin yang bisa menghapus laporan"
  ON public.laporan
  FOR DELETE
  USING (public.current_user_role() = 'admin');

-- ============================================================
-- CARA KHUSUS MENJADIKAN AKUN SEBAGAI ADMIN ATAU TEKNISI
-- (Register publik selalu default 'user'. Jalankan query ini di SQL Editor):
--
-- Jadikan Admin:
-- UPDATE auth.users
-- SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
-- WHERE email = 'email-admin@contoh.com';
--
-- Jadikan Teknisi:
-- UPDATE auth.users
-- SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "teknisi"}'::jsonb
-- WHERE email = 'email-teknisi@contoh.com';
-- ============================================================
