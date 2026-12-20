import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useAuth } from '@/context/auth-context';
import {
  getLaporan,
  createLaporan,
  deleteLaporan,
  updateLaporan,
  requestCancelLaporan,
  resolveCancelLaporan,
} from '@/services/laporanApi';
import type { Laporan, LaporanBaru, StatusLaporan } from '@/services/laporanApi';
import { showToast } from '@/utils/toast';

export interface LaporanContextValue {
  laporan: Laporan[];
  loadingLaporan: boolean;
  errorLaporan: string | Error;
  muatLaporan: () => Promise<void>;
  tambahLaporan: (laporanBaru: LaporanBaru) => Promise<Laporan>;
  hapusLaporan: (id: string | number | null) => Promise<void>;
  perbaruiStatus: (id: string | number | null, status: StatusLaporan) => Promise<Laporan>;
  ajukanPembatalan: (id: string | number | null, alasan: string) => Promise<Laporan>;
  prosesPembatalan: (id: string | number | null, setujui: boolean) => Promise<Laporan>;
}

const LaporanContext = createContext<LaporanContextValue | null>(null);

export function LaporanProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user } = useAuth();
  const [laporan, setLaporan] = useState<Laporan[]>([]);
  const [loadingLaporan, setLoadingLaporan] = useState(false);
  const [errorLaporan, setErrorLaporan] = useState<string | Error>('');
  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || 'active');

  const muatLaporan = useCallback(async (): Promise<void> => {
    setLoadingLaporan(true);
    setErrorLaporan('');
    try {
      setLaporan(await getLaporan(user?.role));
    } catch (e: any) {
      setErrorLaporan(e?.message ? e : new Error('Gagal memuat laporan.'));
    } finally {
      setLoadingLaporan(false);
    }
  }, [user?.role]);

  useEffect(() => {
    if (user) {
      muatLaporan();
    } else {
      setLaporan([]);
      setErrorLaporan('');
    }
  }, [user, muatLaporan]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (appStateRef.current.match(/inactive|background/) && nextAppState === 'active') {
        if (user) muatLaporan();
        showToast('info', 'Kembali ke aplikasi', 'Data segarkan saat pulang ke depan.');
      }
      appStateRef.current = nextAppState;
    });
    return () => subscription.remove();
  }, [user, muatLaporan]);

  const tambahLaporan = useCallback(async (laporanBaru: LaporanBaru): Promise<Laporan> => {
    if (user?.role === 'teknisi') {
      throw new Error('Teknisi tidak memiliki akses untuk membuat laporan.');
    }
    const hasil = await createLaporan({ ...laporanBaru, userId: user?.id ?? null });
    setLaporan((lama) => [hasil, ...lama]);
    showToast('success', 'Laporan terkirim!', `${hasil.judul} tampil paling atas di Beranda.`);
    return hasil;
  }, [user?.id, user?.role]);

  const hapusLaporan = useCallback(async (id: string | number | null): Promise<void> => {
    if (user?.role !== 'admin') {
      throw new Error('Hanya Admin yang dapat menghapus laporan secara langsung.');
    }
    await deleteLaporan(id);
    setLaporan((lama) => lama.filter((x) => String(x.id) !== String(id)));
    showToast('success', 'Laporan dihapus', 'Daftar diperbarui.');
  }, [user?.role]);

  const perbaruiStatus = useCallback(async (id: string | number | null, status: StatusLaporan): Promise<Laporan> => {
    if (user?.role === 'user') {
      throw new Error('User tidak memiliki akses untuk mengubah status laporan.');
    }
    if (user?.role === 'teknisi' && status !== 'Dikerjakan' && status !== 'Selesai' && status !== 'Diverifikasi') {
      throw new Error('Teknisi hanya dapat mengklaim atau menandai laporan selesai.');
    }
    const hasil = await updateLaporan(id, { status });
    setLaporan((lama) => lama.map((x) => (String(x.id) === String(id) ? hasil : x)));
    showToast('info', 'Status diperbarui', `${hasil.judul}: ${status}`);
    return hasil;
  }, [user?.role]);

  const ajukanPembatalan = useCallback(async (id: string | number | null, alasan: string): Promise<Laporan> => {
    const hasil = await requestCancelLaporan(id, alasan);
    setLaporan((lama) => lama.map((x) => (String(x.id) === String(id) ? hasil : x)));
    showToast('info', 'Pengajuan dikirim', 'Menunggu persetujuan (ACC) dari Admin.');
    return hasil;
  }, []);

  const prosesPembatalan = useCallback(async (id: string | number | null, setujui: boolean): Promise<Laporan> => {
    if (user?.role !== 'admin') {
      throw new Error('Hanya Admin yang dapat menyetujui atau menolak pembatalan.');
    }
    const hasil = await resolveCancelLaporan(id, setujui);
    setLaporan((lama) => lama.map((x) => (String(x.id) === String(id) ? hasil : x)));
    showToast(
      setujui ? 'success' : 'info',
      setujui ? 'Pembatalan di-ACC' : 'Pembatalan ditolak',
      setujui ? `${hasil.judul} dibatalkan.` : `${hasil.judul} tetap dilanjutkan.`
    );
    return hasil;
  }, [user?.role]);

  return (
    <LaporanContext.Provider
      value={{
        laporan,
        loadingLaporan,
        errorLaporan,
        muatLaporan,
        tambahLaporan,
        hapusLaporan,
        perbaruiStatus,
        ajukanPembatalan,
        prosesPembatalan,
      }}
    >
      {children}
    </LaporanContext.Provider>
  );
}

export function useLaporan(): LaporanContextValue {
  const ctx = useContext(LaporanContext);
  if (!ctx) throw new Error('useLaporan harus di dalam LaporanProvider');
  return ctx;
}
