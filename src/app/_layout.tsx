import React, { useEffect, useState } from 'react';
import { StatusBar, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, router, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { LaporanProvider } from '@/context/laporan-context';
import SplashScreen from '@/components/SplashScreen';
import PerformanceMonitor from '@/components/PerformanceMonitor';
import { ToastHost } from '@/utils/toast';
import { colors } from '@/constants/theme';

function NavigationGuard(): React.JSX.Element {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (showSplash || loading) return;

    const currentSegment = segments[0] as string | undefined;
    const isAtAuthScreen = !currentSegment || currentSegment === 'index' || currentSegment === 'register';

    if (!user && !isAtAuthScreen) {
      router.replace('/');
    } else if (user && isAtAuthScreen) {
      router.replace('/home');
    }
  }, [user, loading, showSplash, segments]);

  if (showSplash || loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.primary }}>
        <StatusBar barStyle="light-content" />
        <SplashScreen onComplete={() => setShowSplash(false)} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="register" />
      <Stack.Screen name="home" />
      <Stack.Screen name="buat" />
      <Stack.Screen name="peta" />
      <Stack.Screen name="riwayat" />
      <Stack.Screen name="profil" />
      <Stack.Screen name="gps" />
      <Stack.Screen name="notification" />
      <Stack.Screen name="todo" />
    </Stack>
  );
}

export default function RootLayout(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <LaporanProvider>
          <StatusBar barStyle="dark-content" />
          <NavigationGuard />
          <ToastHost />
          <PerformanceMonitor />
        </LaporanProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
