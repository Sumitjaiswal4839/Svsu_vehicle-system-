import * as SecureStore from 'expo-secure-store';
import { setTestMode } from './testMode';

const SESSION_FLAG_KEY = 'svsu_student_session_active';
const ONBOARDING_FLAG_KEY = 'svsu_onboarding_completed';
const ACCESS_TOKEN_KEY = 'svsu_student_access_token';

// In-memory fallback if SecureStore fails (e.g. web iframe or restricted environment)
const memStorage: Record<string, string> = {};

async function safeSetItem(key: string, value: string) {
  memStorage[key] = value;
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // fallback to memory
  }
}

async function safeGetItem(key: string): Promise<string | null> {
  try {
    const val = await SecureStore.getItemAsync(key);
    if (val !== null) return val;
  } catch {
    // fallback
  }
  return memStorage[key] || null;
}

async function safeDeleteItem(key: string) {
  delete memStorage[key];
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // fallback
  }
}

export async function setSessionActive(active: boolean) {
  if (active) {
    await safeSetItem(SESSION_FLAG_KEY, '1');
  } else {
    await safeDeleteItem(SESSION_FLAG_KEY);
    await safeDeleteItem(ACCESS_TOKEN_KEY);
  }
}

export async function setAccessToken(token: string) {
  await safeSetItem(ACCESS_TOKEN_KEY, token);
}

export async function getAccessToken(): Promise<string | null> {
  return safeGetItem(ACCESS_TOKEN_KEY);
}

export async function getSessionActive(): Promise<boolean> {
  const value = await safeGetItem(SESSION_FLAG_KEY);
  return value === '1';
}

export async function setOnboardingCompleted(completed: boolean) {
  if (completed) {
    await safeSetItem(ONBOARDING_FLAG_KEY, '1');
  } else {
    await safeDeleteItem(ONBOARDING_FLAG_KEY);
  }
}

export async function getOnboardingCompleted(): Promise<boolean> {
  const value = await safeGetItem(ONBOARDING_FLAG_KEY);
  return value === '1';
}

/**
 * 1-click Test Mode Bypass:
 * Marks onboarding complete, sets active session, and enables test mode.
 */
export async function bypassAuthForTestMode() {
  if (!__DEV__) {
    throw new Error('Test mode authentication bypass is unavailable in production builds.');
  }
  await setTestMode(true);
  await setOnboardingCompleted(true);
  await setSessionActive(true);
}