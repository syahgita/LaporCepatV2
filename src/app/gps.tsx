import React from 'react';
import { router } from 'expo-router';
import GpsScreen from '@/screens/GpsScreen';

export default function GpsRoute(): React.JSX.Element {
  return <GpsScreen onBack={() => router.back()} />;
}
