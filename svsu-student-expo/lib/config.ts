import Constants from 'expo-constants';

/**
 * Resolve the backend base URL.
 * Priority: EXPO_PUBLIC_API_BASE_URL (.env) -> app.json "extra.apiBaseUrl" -> deployed API fallback.
 *
 * This Expo app uses the student endpoints in the Svsu-Control-Center Next.js
 * backend, including the student-only scan route.
 */
const extra = (Constants.expoConfig?.extra ?? {}) as { apiBaseUrl?: string };

const RAW_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  extra.apiBaseUrl ||
  'https://svsu-vehicle-info.vercel.app';

// Strip trailing slash if present
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');

export const GATE_QR_ENTRY = 'SVSU_GATE_ENTRY';
export const GATE_QR_EXIT = 'SVSU_GATE_EXIT';
