import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

export type UserRole = 'student' | 'corrector' | 'admin';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  photoURL?: string;
  dreamCourse?: string;
  goalScore?: string;
  createdAt: string;
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  userProfile: null,
  loading: true,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let profileUnsubscribe: (() => void) | undefined;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          
          // Use onSnapshot to listen for role changes in real-time
          import('firebase/firestore').then(({ onSnapshot, updateDoc }) => {
            profileUnsubscribe = onSnapshot(userDocRef, async (userDoc) => {
              const email = user.email || '';
              let expectedRole: UserRole = 'student';
              
              if (email === 'diegolindolfo100@gmail.com') {
                expectedRole = 'admin';
              } else if (email.endsWith('@prof.ce.gov.br')) {
                expectedRole = 'corrector';
              } else if (email.endsWith('@aluno.ce.gov.br')) {
                expectedRole = 'student';
              }

              if (userDoc.exists()) {
                const data = userDoc.data() as UserProfile;
                
                // Enforce role based on email if it doesn't match
                // Allow admin to switch roles for testing
                if (email !== 'diegolindolfo100@gmail.com' && data.role !== expectedRole) {
                  try {
                    await updateDoc(userDocRef, { role: expectedRole });
                    data.role = expectedRole;
                  } catch (err) {
                    console.error("Failed to update user role", err);
                  }
                }
                
                setUserProfile(data);
              } else {
                // Create new user profile
                const newProfile: UserProfile = {
                  uid: user.uid,
                  name: user.displayName || 'Usuário',
                  email: email,
                  role: expectedRole,
                  avatarUrl: user.photoURL || '',
                  createdAt: new Date().toISOString(),
                };
                await setDoc(userDocRef, newProfile);
                setUserProfile(newProfile);
              }
              setLoading(false);
            });
          });
        } catch (error) {
          console.error("Error fetching user profile:", error);
          setLoading(false);
        }
      } else {
        setUserProfile(null);
        setLoading(false);
        if (profileUnsubscribe) profileUnsubscribe();
      }
    });

    return () => {
      unsubscribe();
      if (profileUnsubscribe) profileUnsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, userProfile, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
