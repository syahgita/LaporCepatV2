import React from 'react';
import { router } from 'expo-router';
import BuatLaporanScreen from '@/screens/BuatLaporanScreen';
import { useLaporan } from '@/context/laporan-context';
import type { LaporanBaru } from '@/services/laporanApi';

export default function BuatRoute(): React.JSX.Element {
  const { tambahLaporan } = useLaporan();

  const handleSubmit = async (laporanBaru: LaporanBaru) => {
    const hasil = await tambahLaporan(laporanBaru);
    router.replace('/home');
    return hasil;
  };

  return <BuatLaporanScreen onBack={() => router.back()} onSubmit={handleSubmit} />;
}
