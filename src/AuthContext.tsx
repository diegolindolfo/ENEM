import React, { createContext, useContext, useEffect, useState } from 'react';
import { type User, onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { UserProfile, UserRole } from './types';
import { DEV_PREVIEW_PROFILE, isDevStudentPreview } from './lib/devPreview';
import { getAcquisition } from './lib/analytics';
import { syncAcquisition } from './services/leads';

const inFlightAcquisitionSync = new Set<string>();

function syncUserAcquisitionOnce(user: User): void {
  if (typeof window === 'undefined') return;
  const syncKey = `enem_acq_synced_${user.uid}`;
  try {
    if (window.localStorage.getItem(syncKey)) return;
  } catch {
    // Ignore storage access restrictions
  }
  if (inFlightAcquisitionSync.has(user.uid)) return;

  const acq = getAcquisition();
  const hasData =
    (acq.first && Object.keys(acq.first).length > 0) ||
    (acq.last && Object.keys(acq.last).length > 0);
  if (!hasData) return;

  inFlightAcquisitionSync.add(user.uid);
  void user
    .getIdToken()
    .then((token) => syncAcquisition(token, acq))
    .then((res) => {
      if (res.ok) {
        try {
          window.localStorage.setItem(syncKey, '1');
        } catch {
          // Ignore storage write restrictions
        }
      }
    })
    .catch(() => {
      // Silencioso: nunca bloqueia a UX
    })
    .finally(() => {
      inFlightAcquisitionSync.delete(user.uid);
    });
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  authError: string | null;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  userProfile: null,
  loading: true,
  authError: null,
});

export const useAuth = () => useContext(AuthContext);

function getBootstrapAdmins(): string[] {
  const raw = import.meta.env.VITE_ADMIN_EMAILS as string | undefined;
  if (raw && raw.trim().length > 0) {
    return raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (import.meta.env.DEV && isDevStudentPreview()) {
      setCurrentUser({
        uid: DEV_PREVIEW_PROFILE.uid,
        displayName: DEV_PREVIEW_PROFILE.name,
        email: DEV_PREVIEW_PROFILE.email,
        emailVerified: true,
      } as User);
      setUserProfile(DEV_PREVIEW_PROFILE);
      setAuthError(null);
      setLoading(false);
      return;
    }

    let active = true;
    let profileUnsubscribe: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = undefined;
      }

      setCurrentUser(user);
      setAuthError(null);

      if (!user) {
        setUserProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      const userDocRef = doc(db, 'users', user.uid);
      const email = user.email || '';
      const isBootstrapAdmin =
        user.emailVerified && getBootstrapAdmins().includes(email.toLowerCase());

      profileUnsubscribe = onSnapshot(
        userDocRef,
        async (userDoc) => {
          if (!active) return;

          if (userDoc.exists()) {
            const data = userDoc.data() as UserProfile;
            setUserProfile({
              ...data,
              avatarUrl: data.avatarUrl || data.photoURL || user.photoURL || '',
            });
            setLoading(false);
            syncUserAcquisitionOnce(user);
          } else {
            const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'student';
            const cleanDisplayName = user.displayName?.trim();
            const newProfile: UserProfile = {
              uid: user.uid,
              name: (cleanDisplayName || email.split('@')[0] || 'Estudante').slice(0, 120),
              email,
              role: initialRole,
              avatarUrl: user.photoURL || '',
              photoURL: user.photoURL || '',
              createdAt: new Date().toISOString(),
            };
            try {
              await setDoc(userDocRef, newProfile);
              if (active) {
                setUserProfile(newProfile);
                setLoading(false);
                syncUserAcquisitionOnce(user);
              }
            } catch (err) {
              console.error('Failed to create user profile:', err);
              if (active) {
                setAuthError('Não foi possível inicializar seu perfil no banco de dados.');
                setLoading(false);
              }
            }
          }
        },
        (error) => {
          console.error('Error listening to user profile:', error);
          if (active) {
            setAuthError('Erro ao carregar seu perfil. Tente recarregar a página.');
            setLoading(false);
          }
        }
      );
    });

    return () => {
      active = false;
      unsubscribeAuth();
      if (profileUnsubscribe) profileUnsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, userProfile, loading, authError }}>
      {children}
    </AuthContext.Provider>
  );
};
