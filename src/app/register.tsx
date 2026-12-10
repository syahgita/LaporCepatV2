import React from 'react';
import { router } from 'expo-router';
import RegisterScreen from '@/screens/RegisterScreen';

export default function RegisterRoute(): React.JSX.Element {
  return <RegisterScreen onGoLogin={() => router.back()} />;
}
