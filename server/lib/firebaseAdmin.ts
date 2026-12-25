import fs from 'node:fs';
import path from 'node:path';
import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;
let serviceAccountAvailable = false;

interface AppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function normalizeDatabaseId(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed === '(default)') return undefined;
  return trimmed;
}

export function isManagedGoogleCloudRuntime(): boolean {
  return Boolean(
    process.env.K_SERVICE ||
      process.env.FUNCTION_TARGET ||
      process.env.FIREBASE_CONFIG
  );
}

export function resetFirebaseAdminForTests() {
  cachedApp = null;
  cachedDb = null;
  serviceAccountAvailable = false;
}

function readLocalAppletConfig(): AppletConfig {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as AppletConfig;
    }
  } catch {
    // Ignore invalid optional file
  }
  return {};
}

export function getFirebaseAdminApp(): App {
  if (cachedApp) return cachedApp;

  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0];
    serviceAccountAvailable = Boolean(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
        process.env.FIREBASE_SERVICE_ACCOUNT ||
        process.env.GOOGLE_APPLICATION_CREDENTIALS ||
        isManagedGoogleCloudRuntime()
    );
    return cachedApp;
  }

  const rawServiceAccount =
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT;
  const localConfig = readLocalAppletConfig();

  if (rawServiceAccount && rawServiceAccount.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawServiceAccount);
      cachedApp = initializeApp({
        credential: cert(parsed),
        projectId: parsed.project_id || localConfig.projectId,
      });
      serviceAccountAvailable = true;
      return cachedApp;
    } catch (err) {
      console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT JSON:', err);
    }
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    serviceAccountAvailable = true;
    cachedApp = initializeApp(
      localConfig.projectId ? { projectId: localConfig.projectId } : undefined
    );
    return cachedApp;
  }

  if (isManagedGoogleCloudRuntime()) {
    serviceAccountAvailable = true;
    cachedApp = initializeApp();
    return cachedApp;
  }

  serviceAccountAvailable = false;
  cachedApp = initializeApp(
    localConfig.projectId ? { projectId: localConfig.projectId } : undefined
  );
  return cachedApp;
}

export function hasServiceAccountCredentials(): boolean {
  getFirebaseAdminApp();
  return serviceAccountAvailable;
}

export function getAdminDb(): Firestore {
  if (cachedDb) return cachedDb;
  const app = getFirebaseAdminApp();
  const localConfig = readLocalAppletConfig();
  const databaseId =
    normalizeDatabaseId(process.env.FIREBASE_DATABASE_ID) ??
    (isManagedGoogleCloudRuntime() ? undefined : normalizeDatabaseId(localConfig.firestoreDatabaseId));
  cachedDb = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  return cachedDb;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const app = getFirebaseAdminApp();
  return getAuth(app).verifyIdToken(idToken);
}

export function getBootstrapAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS;
  if (raw && raw.trim().length > 0) {
    return raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}
