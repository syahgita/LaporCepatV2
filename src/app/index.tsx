import React from 'react';
import { router } from 'expo-router';
import LoginScreen from '@/screens/LoginScreen';

export default function IndexRoute(): React.JSX.Element {
  return <LoginScreen onGoRegister={() => router.push('/register')} />;
}
