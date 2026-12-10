import React from 'react';
import { router } from 'expo-router';
import NotificationScreen from '@/screens/NotificationScreen';

export default function NotificationRoute(): React.JSX.Element {
  return (
    <NotificationScreen
      onBack={() => router.back()}
      onNavigate={(screen) => router.push(`/${screen}`)}
    />
  );
}
