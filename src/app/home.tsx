import React from 'react';
import { router } from 'expo-router';
import HomeScreen, { type AppScreen } from '@/screens/HomeScreen';
import { useLaporan } from '@/context/laporan-context';

export default function HomeRoute(): React.JSX.Element {
  const { laporan, loadingLaporan, errorLaporan, muatLaporan, hapusLaporan, perbaruiStatus, ajukanPembatalan, prosesPembatalan } = useLaporan();

  const handleNavigate = (screen: AppScreen) => {
    if (screen === 'home') return;
    router.push(`/${screen}`);
  };

  return (
    <HomeScreen
      laporan={laporan}
      onNavigate={handleNavigate}
      loading={loadingLaporan}
      error={errorLaporan}
      onRefresh={muatLaporan}
      onDelete={hapusLaporan}
      onUpdateStatus={perbaruiStatus}
      onRequestCancel={ajukanPembatalan}
      onResolveCancel={prosesPembatalan}
    />
  );
}
