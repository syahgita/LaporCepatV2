import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });

export async function registerForPushNotifications(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') throw new Error('Izin notifikasi belum diberikan.');
  const projectId = Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
  const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  return token.data;
}

export async function sendLocalDemoNotification(): Promise<void> {
  await Notifications.scheduleNotificationAsync({ content: { title: 'LaporCepat', body: 'Notifikasi uji berhasil diterima.', data: { screen: 'riwayat' } }, trigger: null });
}
