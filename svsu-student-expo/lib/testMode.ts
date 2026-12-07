import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StudentProfile, EntryRecord } from './types';

const TEST_MODE_KEY = 'svsu_test_mode_active_v2';
const MOCK_PROFILE_KEY = 'svsu_mock_student_profile';
export const TEST_MODE_AVAILABLE = __DEV__;

const ENV_TEST_MODE = TEST_MODE_AVAILABLE && process.env.EXPO_PUBLIC_TEST_MODE === 'true';

// In-memory cache for synchronous checks
let testModeCached: boolean = ENV_TEST_MODE;
let initialized = false;
let inMemoryProfile: StudentProfile | undefined;

function getDemoData(): typeof import('./demoData') {
  if (!TEST_MODE_AVAILABLE) {
    throw new Error('Demo data is only available in development builds.');
  }
  return require('./demoData') as typeof import('./demoData');
}

/**
 * Initializes and reads the current test mode state from storage.
 */
export async function isTestModeEnabled(): Promise<boolean> {
  if (!TEST_MODE_AVAILABLE) {
    if (initialized) return false;
    testModeCached = false;
    initialized = true;
    try {
      await AsyncStorage.multiRemove([TEST_MODE_KEY, MOCK_PROFILE_KEY]);
    } catch (err) {
      console.warn('Failed to clear persisted test mode data', err);
    }
    return false;
  }
  if (initialized) return testModeCached;
  try {
    const val = await AsyncStorage.getItem(TEST_MODE_KEY);
    if (val !== null) {
      testModeCached = val === '1';
    } else {
      testModeCached = ENV_TEST_MODE;
      await AsyncStorage.setItem(TEST_MODE_KEY, testModeCached ? '1' : '0');
    }
  } catch {
    testModeCached = ENV_TEST_MODE;
  }
  initialized = true;
  return testModeCached;
}

/**
 * Synchronous test mode check using memory cache.
 */
export function isTestModeActiveSync(): boolean {
  return testModeCached;
}

/**
 * Enable or disable Test Mode.
 */
export async function setTestMode(enabled: boolean): Promise<void> {
  const nextValue = TEST_MODE_AVAILABLE && enabled;
  testModeCached = nextValue;
  initialized = true;
  try {
    if (TEST_MODE_AVAILABLE) {
      await AsyncStorage.setItem(TEST_MODE_KEY, nextValue ? '1' : '0');
    } else {
      await AsyncStorage.multiRemove([TEST_MODE_KEY, MOCK_PROFILE_KEY]);
    }
  } catch (err) {
    console.warn('Failed to persist test mode setting', err);
  }
}

/**
 * Get the current mock student profile.
 */
export async function getMockStudentProfile(): Promise<StudentProfile> {
  try {
    const json = await AsyncStorage.getItem(MOCK_PROFILE_KEY);
    if (json) {
      const parsed = JSON.parse(json) as StudentProfile;
      // Auto-upgrade legacy mock data without buildingName
      if (parsed.entries && parsed.entries[0] && !parsed.entries[0].buildingName) {
        parsed.entries = getDemoData().INITIAL_MOCK_PROFILE.entries;
        await AsyncStorage.setItem(MOCK_PROFILE_KEY, JSON.stringify(parsed));
      }
      inMemoryProfile = parsed;
      return parsed;
    }
  } catch {
    // fallback to in-memory
  }
  if (!inMemoryProfile) {
    inMemoryProfile = { ...getDemoData().INITIAL_MOCK_PROFILE };
  }
  return inMemoryProfile;
}

/**
 * Update mock profile with partial changes (e.g. from Edit Profile screen).
 */
export async function updateMockStudentProfile(
  updates: Partial<StudentProfile>
): Promise<StudentProfile> {
  const current = await getMockStudentProfile();
  inMemoryProfile = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  try {
    await AsyncStorage.setItem(MOCK_PROFILE_KEY, JSON.stringify(inMemoryProfile));
  } catch (err) {
    console.warn('Failed to save mock profile to storage', err);
  }
  return inMemoryProfile;
}

/**
 * Simulate an Entry or Exit scan in test mode.
 */
export async function simulateGateScan(
  isEntry: boolean,
  buildingInfo?: {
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
  const profile = await getMockStudentProfile();
  const entries = [...(profile.entries || [])];

  const defaultBuilding = buildingInfo || {
    id: '2E',
    code: '2E',
    name: 'Building 2 East',
    location: 'Engineering & Technology Wing',
    type: 'building' as const,
  };

  if (isEntry) {
    // Check if there is already an active entry
    const activeEntry = entries.find((e) => !e.exitTime);
    if (activeEntry) {
      // Auto-exit the previous active one or update
      activeEntry.exitTime = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    }
    const newEntry: EntryRecord = {
      id: `entry-mock-${Date.now()}`,
      entryTime: new Date().toISOString(),
      exitTime: null,
      vehicleNo: profile.vehicleNo,
      isTemporary: false,
      buildingId: defaultBuilding.id || '2E',
      buildingCode: defaultBuilding.code || '2E',
      buildingName: defaultBuilding.name || 'Building 2 East',
      location: defaultBuilding.location || 'Campus Facilities',
      type: defaultBuilding.type || 'building',
    };
    entries.unshift(newEntry);
    await updateMockStudentProfile({ entries });
    return {
      success: true,
      message: `${defaultBuilding.name} Check-In logged (Test Mode)`,
      isEntry: true,
      buildingName: defaultBuilding.name,
    };
  } else {
    // Find active entry to exit
    const activeEntry = entries.find((e) => !e.exitTime);
    let exitedBuilding = 'Building';
    if (activeEntry) {
      activeEntry.exitTime = new Date().toISOString();
      exitedBuilding = activeEntry.buildingName || 'Building';
    } else {
      // If none active, add a completed entry record
      const entryTime = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      entries.unshift({
        id: `entry-mock-${Date.now()}`,
        entryTime,
        exitTime: new Date().toISOString(),
        vehicleNo: profile.vehicleNo,
        isTemporary: false,
        buildingId: defaultBuilding.id || '2E',
        buildingCode: defaultBuilding.code || '2E',
        buildingName: defaultBuilding.name || 'Building 2 East',
        location: defaultBuilding.location,
        type: defaultBuilding.type || 'building',
      });
      exitedBuilding = defaultBuilding.name || 'Building';
    }
    await updateMockStudentProfile({ entries });
    return {
      success: true,
      message: `${exitedBuilding} Check-Out logged (Test Mode)`,
      isEntry: false,
      buildingName: exitedBuilding,
    };
  }
}

/**
 * Toggle campus presence status (Inside vs Outside) for testing UI states quickly.
 */
export async function toggleCampusPresence(): Promise<boolean> {
  const profile = await getMockStudentProfile();
  const hasActive = profile.entries?.some((e) => !e.exitTime);
  await simulateGateScan(!hasActive);
  return !hasActive;
}

/**
 * Reset mock data back to factory defaults.
 */
export async function resetMockData(): Promise<void> {
  inMemoryProfile = { ...getDemoData().INITIAL_MOCK_PROFILE };
  try {
    await AsyncStorage.removeItem(MOCK_PROFILE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Mock notifications for preview.
 */
export function getMockNotifications() {
  return [
    {
      id: 'notif-1',
      title: 'Gate Pass Active',
      message: 'Your gate entry for HR 26 BR 9999 was verified at Gate 1.',
      type: 'INFO',
      createdAt: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
    },
    {
      id: 'notif-2',
      title: 'Speed Limit Notice',
      message: 'Campus speed limit is 20 km/h. Please drive safely.',
      type: 'WARNING',
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'notif-3',
      title: 'Verification Complete',
      message: 'Your vehicle RC and Student ID have been verified by SVSU Security.',
      type: 'SUCCESS',
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
}
