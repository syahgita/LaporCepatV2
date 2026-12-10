import React from 'react';
import { router } from 'expo-router';
import ProfilScreen from '@/screens/ProfilScreen';
import { useLaporan } from '@/context/laporan-context';

export default function ProfilRoute(): React.JSX.Element {
  const { laporan } = useLaporan();

  return (
    <ProfilScreen
      onBack={() => router.back()}
      laporanCount={laporan.length}
      onBuat={() => router.push('/buat')}
      onRiwayat={() => router.push('/riwayat')}
    />
  );
}
