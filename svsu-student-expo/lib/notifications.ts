import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const NOTIF_PERMISSION_KEY = 'svsu_notif_permission_granted';
const GATE_CHANNEL_ID = 'svsu-gate-scans';

async function ensureNotificationChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(GATE_CHANNEL_ID, {
      name: 'SVSU Gate Scan Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 120, 80, 120],
      sound: 'default',
    });
  } catch {
    // ignore channel registration failure on unsupported runtimes
  }
}

// Safely configure notification behavior for foreground alerts
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Graceful fallback if native module is unavailable in Expo Go
}

/**
 * Check if notifications are allowed on this device.
 */
export async function getNotificationPermissionStatus(): Promise<boolean> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') {
      await AsyncStorage.setItem(NOTIF_PERMISSION_KEY, '1');
      return true;
    }
    const saved = await AsyncStorage.getItem(NOTIF_PERMISSION_KEY);
    return saved === '1';
  } catch {
    const saved = await AsyncStorage.getItem(NOTIF_PERMISSION_KEY);
    return saved === '1';
  }
}

/**
 * Request notification permissions from the user.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    const granted = finalStatus === 'granted';
    await AsyncStorage.setItem(NOTIF_PERMISSION_KEY, granted ? '1' : '0');
    return granted;
  } catch {
    // If native request fails (e.g. web or Expo Go), enable locally
    await AsyncStorage.setItem(NOTIF_PERMISSION_KEY, '1');
    return true;
  }
}

/**
 * Trigger a local test alert notification.
 */
export async function sendLocalNotification(
  title: string,
  body: string
): Promise<boolean> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      if (requested.status !== 'granted') {
        return false;
      }
      await AsyncStorage.setItem(NOTIF_PERMISSION_KEY, '1');
    }

    await ensureNotificationChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: GATE_CHANNEL_ID } : {}),
      },
      trigger: null, // immediate
    });
    return true;
  } catch {
    return false;
  }
}
