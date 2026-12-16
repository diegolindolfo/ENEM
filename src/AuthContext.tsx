import React, { createContext, useContext, useEffect, useState } from 'react';
import { type User, onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { UserProfile, UserRole } from './types';
import { DEV_PREVIEW_PROFILE, isDevStudentPreview } from './lib/devPreview';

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
