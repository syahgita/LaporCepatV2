import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useAuth } from '@/context/auth-context';
import { getLaporan, createLaporan, deleteLaporan, updateLaporan } from '@/services/laporanApi';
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
      setLaporan(await getLaporan());
    } catch (e: any) {
      setErrorLaporan(e?.message ? e : new Error('Gagal memuat laporan.'));
    } finally {
      setLoadingLaporan(false);
    }
  }, []);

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
    const hasil = await createLaporan(laporanBaru);
    setLaporan((lama) => [hasil, ...lama]);
    showToast('success', 'Laporan terkirim!', `${hasil.judul} tampil paling atas di Beranda.`);
    return hasil;
  }, []);

  const hapusLaporan = useCallback(async (id: string | number | null): Promise<void> => {
    await deleteLaporan(id);
    setLaporan((lama) => lama.filter((x) => String(x.id) !== String(id)));
    showToast('success', 'Laporan dihapus', 'Daftar diperbarui.');
  }, []);

  const perbaruiStatus = useCallback(async (id: string | number | null, status: StatusLaporan): Promise<Laporan> => {
    const hasil = await updateLaporan(id, { status });
    setLaporan((lama) => lama.map((x) => (String(x.id) === String(id) ? hasil : x)));
    showToast('info', 'Status diperbarui', `${hasil.judul}: ${status}`);
    return hasil;
  }, []);

  return (
    <LaporanContext.Provider
      value={{ laporan, loadingLaporan, errorLaporan, muatLaporan, tambahLaporan, hapusLaporan, perbaruiStatus }}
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
