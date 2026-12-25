import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetApps = vi.fn(() => []);
const mockInitializeApp = vi.fn((..._args: unknown[]) => ({ name: '[DEFAULT]' }));
const mockGetFirestore = vi.fn((..._args: unknown[]) => ({ db: true }));

vi.mock('firebase-admin/app', () => ({
  getApps: () => mockGetApps(),
  initializeApp: (...args: unknown[]) => mockInitializeApp(...args),
  cert: (creds: unknown) => ({ cert: creds }),
}));

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: (...args: unknown[]) => mockGetFirestore(...args),
}));

vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: vi.fn() }),
}));

import {
  getAdminDb,
  hasServiceAccountCredentials,
  isManagedGoogleCloudRuntime,
  resetFirebaseAdminForTests,
} from '../lib/firebaseAdmin.js';

const ENV_KEYS = [
  'K_SERVICE',
  'FUNCTION_TARGET',
  'FIREBASE_CONFIG',
  'FIREBASE_SERVICE_ACCOUNT',
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'FIREBASE_DATABASE_ID',
] as const;

describe('firebaseAdmin managed GCP runtime & (default) DB', () => {
  const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    vi.clearAllMocks();
    resetFirebaseAdminForTests();
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
    resetFirebaseAdminForTests();
  });

  it('detects managed Google Cloud runtime env flags', () => {
    expect(isManagedGoogleCloudRuntime()).toBe(false);

    process.env.K_SERVICE = 'api';
    expect(isManagedGoogleCloudRuntime()).toBe(true);
    delete process.env.K_SERVICE;

    process.env.FUNCTION_TARGET = 'api';
    expect(isManagedGoogleCloudRuntime()).toBe(true);
    delete process.env.FUNCTION_TARGET;

    process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: 'enem-ai-prod' });
    expect(isManagedGoogleCloudRuntime()).toBe(true);
  });

  it('enables Admin credentials via ADC when running inside Cloud Functions / Cloud Run', () => {
    process.env.K_SERVICE = 'api';
    expect(hasServiceAccountCredentials()).toBe(true);
    expect(mockInitializeApp).toHaveBeenCalledTimes(1);
    expect(mockInitializeApp).toHaveBeenCalledWith();
  });

  it('uses default Firestore database when FIREBASE_DATABASE_ID is empty or "(default)" in managed runtime', () => {
    process.env.K_SERVICE = 'api';
    process.env.FIREBASE_DATABASE_ID = '(default)';
    getAdminDb();
    expect(mockGetFirestore).toHaveBeenCalledTimes(1);
    expect(mockGetFirestore).toHaveBeenCalledWith(expect.any(Object));

    vi.clearAllMocks();
    resetFirebaseAdminForTests();
    delete process.env.FIREBASE_DATABASE_ID;
    getAdminDb();
    expect(mockGetFirestore).toHaveBeenCalledTimes(1);
    expect(mockGetFirestore).toHaveBeenCalledWith(expect.any(Object));
  });

  it('passes explicit databaseId when FIREBASE_DATABASE_ID specifies a named DB', () => {
    process.env.K_SERVICE = 'api';
    process.env.FIREBASE_DATABASE_ID = 'custom-db-id';
    getAdminDb();
    expect(mockGetFirestore).toHaveBeenCalledTimes(1);
    expect(mockGetFirestore).toHaveBeenCalledWith(expect.any(Object), 'custom-db-id');
  });
});
