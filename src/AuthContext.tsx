import React, { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { User } from 'firebase/auth';
import type { UserProfile, UserRole } from './types';
import { DEV_PREVIEW_PROFILE, isDevStudentPreview } from './lib/devPreview';
import { getAcquisition } from './lib/analytics';
import { syncAcquisition } from './services/leads';

const HAS_AUTH_STORAGE_KEY = 'disserte_has_auth';
const DEV_PREVIEW_AVATAR_KEY = 'enem_dev_preview_avatar';
const LIGHT_PUBLIC_PATHS = new Set(['/', '/termos', '/privacidade']);

function readDevPreviewAvatar(): string {
  if (!import.meta.env.DEV || typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(DEV_PREVIEW_AVATAR_KEY) || '';
  } catch {
    return '';
  }
}

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function isLightPublicPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return (
    LIGHT_PUBLIC_PATHS.has(normalized) ||
    normalized === '/temas' ||
    normalized.startsWith('/temas/') ||
    normalized.startsWith('/evolucao/')
  );
}

function readAuthHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(HAS_AUTH_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeAuthHint(hasAuth: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (hasAuth) {
      window.localStorage.setItem(HAS_AUTH_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(HAS_AUTH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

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

function createDevPreviewUser(): User {
  return {
    uid: DEV_PREVIEW_PROFILE.uid,
    displayName: DEV_PREVIEW_PROFILE.name,
    email: DEV_PREVIEW_PROFILE.email,
    emailVerified: true,
  } as User;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const isDevPreview = import.meta.env.DEV && isDevStudentPreview();
  const needsAuthNow = !isDevPreview && (!isLightPublicPath(location.pathname) || readAuthHint());

  const [authStarted, setAuthStarted] = useState<boolean>(needsAuthNow);
  const [authReady, setAuthReady] = useState<boolean>(isDevPreview);
  const [currentUser, setCurrentUser] = useState<User | null>(() =>
    isDevPreview ? createDevPreviewUser() : null
  );
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    if (!isDevPreview) return null;
    const savedAvatar = readDevPreviewAvatar();
    return savedAvatar
      ? { ...DEV_PREVIEW_PROFILE, avatarUrl: savedAvatar }
      : DEV_PREVIEW_PROFILE;
  });
  const [loading, setLoading] = useState<boolean>(needsAuthNow);
  const [authError, setAuthError] = useState<string | null>(null);

  const shouldRunAuth = !isDevPreview && (authStarted || needsAuthNow);

  useEffect(() => {
    if (isDevPreview) {
      const savedAvatar = readDevPreviewAvatar();
      setCurrentUser(createDevPreviewUser());
      setUserProfile(
        savedAvatar ? { ...DEV_PREVIEW_PROFILE, avatarUrl: savedAvatar } : DEV_PREVIEW_PROFILE
      );
      setAuthError(null);
      setAuthReady(true);
      setLoading(false);

      const handlePreviewAvatarChange = (event: Event) => {
        const nextAvatar =
          event instanceof CustomEvent && typeof event.detail === 'string'
            ? event.detail
            : readDevPreviewAvatar();
        setUserProfile((prev) =>
          prev ? { ...prev, avatarUrl: nextAvatar } : { ...DEV_PREVIEW_PROFILE, avatarUrl: nextAvatar }
        );
      };
      window.addEventListener('disserte:preview-avatar-change', handlePreviewAvatarChange);
      return () => {
        window.removeEventListener('disserte:preview-avatar-change', handlePreviewAvatarChange);
      };
    }

    if (!shouldRunAuth) {
      return;
    }

    setAuthStarted((prev) => (prev ? prev : true));

    let active = true;
    let unsubscribeAuth: (() => void) | undefined;
    let profileUnsubscribe: (() => void) | undefined;

    Promise.all([import('./firebase'), import('firebase/auth'), import('firebase/firestore')])
      .then(([{ auth, db }, { onAuthStateChanged }, { doc, onSnapshot, setDoc }]) => {
        if (!active) return;

        unsubscribeAuth = onAuthStateChanged(auth, (user) => {
          if (!active) return;
          if (profileUnsubscribe) {
            profileUnsubscribe();
            profileUnsubscribe = undefined;
          }

          setCurrentUser(user);
          setAuthError(null);

          if (!user) {
            writeAuthHint(false);
            setUserProfile(null);
            setAuthReady(true);
            setLoading(false);
            return;
          }

          writeAuthHint(true);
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
                setAuthReady(true);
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
                    setAuthReady(true);
                    setLoading(false);
                    syncUserAcquisitionOnce(user);
                  }
                } catch (err) {
                  console.error('Failed to create user profile:', err);
                  if (active) {
                    setAuthError('Não foi possível inicializar seu perfil no banco de dados.');
                    setAuthReady(true);
                    setLoading(false);
                  }
                }
              }
            },
            (error) => {
              console.error('Error listening to user profile:', error);
              if (active) {
                setAuthError('Erro ao carregar seu perfil. Tente recarregar a página.');
                setAuthReady(true);
                setLoading(false);
              }
            }
          );
        });
      })
      .catch((error) => {
        console.error('Failed to initialize Firebase auth:', error);
        if (active) {
          setAuthError('Não foi possível carregar o serviço de autenticação. Tente recarregar.');
          setAuthReady(true);
          setLoading(false);
        }
      });

    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
      if (profileUnsubscribe) profileUnsubscribe();
    };
  }, [isDevPreview, shouldRunAuth]);

  const effectiveLoading = isDevPreview ? false : shouldRunAuth && !authReady ? true : loading;

  return (
    <AuthContext.Provider value={{ currentUser, userProfile, loading: effectiveLoading, authError }}>
      {children}
    </AuthContext.Provider>
  );
};
