-- ============================================================
-- LaporCepat — Skema Tabel & Row Level Security (RLS) Supabase
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

-- 1. Buat tabel laporan
CREATE TABLE IF NOT EXISTS public.laporan (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL DEFAULT auth.uid(),
  judul TEXT NOT NULL,
  lokasi TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Dilaporkan' CHECK (status IN ('Dilaporkan', 'Diverifikasi', 'Dikerjakan', 'Selesai', 'Ditolak')),
  emoji TEXT NOT NULL DEFAULT '🕳️',
  deskripsi TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  foto TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Aktifkan Row Level Security (RLS)
ALTER TABLE public.laporan ENABLE ROW LEVEL SECURITY;

-- 3. Kebijakan RLS: isolasi data per pengguna (auth.uid() = user_id)
CREATE POLICY "User hanya bisa melihat laporan miliknya"
  ON public.laporan
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "User hanya bisa membuat laporan atas namanya sendiri"
  ON public.laporan
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "User hanya bisa mengubah laporan miliknya"
  ON public.laporan
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "User hanya bisa menghapus laporan miliknya"
  ON public.laporan
  FOR DELETE
  USING (auth.uid() = user_id);
