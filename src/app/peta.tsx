import React from 'react';
import { router } from 'expo-router';
import MapScreen from '@/screens/MapScreen';
import { useLaporan } from '@/context/laporan-context';

export default function PetaRoute(): React.JSX.Element {
  const { laporan, perbaruiStatus } = useLaporan();

  return <MapScreen laporan={laporan} onBack={() => router.back()} onUpdateStatus={perbaruiStatus} />;
}
