import React from 'react';
import { router } from 'expo-router';
import RiwayatScreen from '@/screens/RiwayatScreen';
import { useLaporan } from '@/context/laporan-context';

export default function RiwayatRoute(): React.JSX.Element {
  const { laporan, hapusLaporan, perbaruiStatus, ajukanPembatalan, prosesPembatalan } = useLaporan();

  return (
    <RiwayatScreen
      laporan={laporan}
      onBack={() => router.back()}
      onDelete={hapusLaporan}
      onUpdateStatus={perbaruiStatus}
      onRequestCancel={ajukanPembatalan}
      onResolveCancel={prosesPembatalan}
    />
  );
}
