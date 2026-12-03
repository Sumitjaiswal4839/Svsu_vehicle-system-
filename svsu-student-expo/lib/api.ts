import { API_BASE_URL } from './config';
import { getAccessToken } from './auth';
import {
  isTestModeEnabled,
  getMockStudentProfile,
  updateMockStudentProfile,
  simulateGateScan,
  getMockNotifications,
  resetMockData,
} from './testMode';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Handles mock responses when the app is running in Test / Preview mode.
 */
async function handleMockRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();

  // Normalize path without query params for matching
  const cleanPath = path.split('?')[0];

  if (cleanPath === '/api/profile') {
    if (method === 'GET') {
      const profile = await getMockStudentProfile();
      return profile as unknown as T;
    }
    if (method === 'POST') {
      const body = options.body ? JSON.parse(options.body as string) : {};
      const updated = await updateMockStudentProfile(body);
      return { success: true, profile: updated } as unknown as T;
    }
    if (method === 'DELETE') {
      await resetMockData();
      return { success: true, message: 'Account data reset in test mode' } as unknown as T;
    }
  }

  if (cleanPath === '/api/maintenance') {
    return { maintenanceMode: false } as unknown as T;
  }

  if (cleanPath === '/api/auth/student/login') {
    return { success: true, message: 'Test Mode Login', token: 'test-token' } as unknown as T;
  }

  if (cleanPath === '/api/auth/student/reset-password') {
    return { success: true, name: 'Aarav Sharma' } as unknown as T;
  }

  if (cleanPath === '/api/entry') {
    let bodyObj: any = {};
    try {
      if (options.body) bodyObj = JSON.parse(options.body as string);
    } catch {}
    const res = await simulateGateScan(true, bodyObj.buildingInfo);
    return res as unknown as T;
  }

  if (cleanPath === '/api/student/scans') {
    let bodyObj: any = {};
    try {
      if (options.body) bodyObj = JSON.parse(options.body as string);
    } catch {}
    const isEntry = bodyObj.action === 'ENTRY';
    const res = await simulateGateScan(isEntry, {
      code: bodyObj.buildingCode,
      name: bodyObj.buildingCode,
      type: bodyObj.buildingCode?.toLowerCase().includes('gate') ? 'gate' : 'building',
    });
    return res as unknown as T;
  }

  if (cleanPath === '/api/exit') {
    let bodyObj: any = {};
    try {
      if (options.body) bodyObj = JSON.parse(options.body as string);
    } catch {}
    const res = await simulateGateScan(false, bodyObj.buildingInfo);
    return res as unknown as T;
  }

  if (cleanPath === '/api/notifications') {
    return getMockNotifications() as unknown as T;
  }

  if (cleanPath === '/api/feedback') {
    return { success: true, message: 'Feedback received (Test Mode)' } as unknown as T;
  }

  if (cleanPath === '/api/auth/logout') {
    return { success: true } as unknown as T;
  }

  // Fallback mock response for any unhandled endpoint
  return { success: true, message: 'Mock response (Test Mode)' } as unknown as T;
}

/**
 * Thin wrapper around fetch talking to the Next.js backend,
 * with automatic fallback / routing to mock handlers when Test Mode is active.
 */
async function request<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const inTestMode = await isTestModeEnabled();
  if (inTestMode) {
    // Return simulated response with a slight realistic delay (80ms)
    await new Promise((r) => setTimeout(r, 80));
    return handleMockRequest<T>(path, options);
  }

  try {
    const token = await getAccessToken();
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'include', // Needed for web browsers to send the cookie
      headers: {
        'Content-Type': 'application/json',
        'X-Mobile-Client': 'true',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });

    let data: any = null;
    try {
      data = await res.json();
    } catch {
      // Non-JSON response (e.g. network/HTML error page)
    }

    if (!res.ok) {
      const message =
        (data && (data.error || data.message)) ||
        `Request failed with status ${res.status}`;
      throw new ApiError(message, res.status);
    }

    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    // Network error or backend offline
    const errMsg = (err as Error)?.message || 'Network request failed';
    throw new ApiError(
      `${errMsg}. Is backend running on ${API_BASE_URL}? Tip: Enable Test Mode to preview without backend.`,
      0
    );
  }
}

export const api = {
  get: <T = any>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T = any>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  del: <T = any>(path: string) => request<T>(path, { method: 'DELETE' }),
};

