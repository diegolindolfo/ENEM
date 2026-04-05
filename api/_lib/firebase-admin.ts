import admin from "firebase-admin";

let initialized = false;

export function getFirebaseAdmin() {
  if (!initialized) {
    // In Vercel, use FIREBASE_SERVICE_ACCOUNT env var (JSON string)
    // or GOOGLE_APPLICATION_CREDENTIALS file path
    if (!admin.apps.length) {
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
      if (serviceAccount) {
        const parsed = JSON.parse(serviceAccount);
        admin.initializeApp({
          credential: admin.credential.cert(parsed),
          projectId: parsed.project_id,
        });
      } else {
        // Falls back to GOOGLE_APPLICATION_CREDENTIALS or ADC
        admin.initializeApp();
      }
    }
    initialized = true;
  }
  return admin;
}

export async function verifyToken(authHeader: string | undefined): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.split("Bearer ")[1];
  try {
    const adminSdk = getFirebaseAdmin();
    const decoded = await adminSdk.auth().verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}
