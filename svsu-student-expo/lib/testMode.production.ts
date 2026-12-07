import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StudentProfile, EntryRecord } from './types';

const TEST_MODE_KEY = 'svsu_test_mode_active_v2';
const MOCK_PROFILE_KEY = 'svsu_mock_student_profile';

export const TEST_MODE_AVAILABLE = false;

async function clearTestState(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([TEST_MODE_KEY, MOCK_PROFILE_KEY]);
  } catch (error) {
    console.warn('Failed to clear persisted test mode data', error);
  }
}

function throwTestModeUnavailable(): never {
  throw new Error('Test mode is unavailable in production builds.');
}

export async function isTestModeEnabled(): Promise<boolean> {
  await clearTestState();
  return false;
}

export function isTestModeActiveSync(): boolean {
  return false;
}

export async function setTestMode(_enabled: boolean): Promise<void> {
  await clearTestState();
}

export async function getMockStudentProfile(): Promise<StudentProfile> {
  return throwTestModeUnavailable();
}

export async function updateMockStudentProfile(
  _updates: Partial<StudentProfile>
): Promise<StudentProfile> {
  return throwTestModeUnavailable();
}

export async function simulateGateScan(
  _isEntry: boolean,
  _buildingInfo?: {
    id?: string;
    code?: string;
    name?: string;
    location?: string;
    type?: 'building' | 'gate';
  }
): Promise<{
  success: boolean;
  message: string;
  isEntry: boolean;
  buildingName?: string;
}> {
  return throwTestModeUnavailable();
}

export async function toggleCampusPresence(): Promise<boolean> {
  return throwTestModeUnavailable();
}

export async function resetMockData(): Promise<void> {
  await clearTestState();
}

export function getMockNotifications(): never {
  return throwTestModeUnavailable();
}
