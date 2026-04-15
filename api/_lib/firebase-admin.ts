import admin from "firebase-admin";

let initialized = false;

export function getFirebaseAdmin() {
  if (!initialized) {
    if (!admin.apps.length) {
      // Support both naming conventions for the env var
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT;
      if (serviceAccount) {
        try {
          const parsed = JSON.parse(serviceAccount);
          admin.initializeApp({
            credential: admin.credential.cert(parsed),
            projectId: parsed.project_id,
          });
        } catch (parseError) {
          console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT JSON:", parseError);
          // Fall back to ADC
          admin.initializeApp();
        }
      } else {
        console.warn("No FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT env var found. Falling back to ADC.");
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
  } catch (error) {
    console.error("Token verification failed:", error);
    return null;
  }
}
