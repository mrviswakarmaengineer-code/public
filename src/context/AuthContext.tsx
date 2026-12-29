import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  authFetch,
  logOut,
  registerWithEmail,
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase';
import type { Profile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: Profile | null;
  adminExists: boolean;
  loading: boolean;
  error: string | null;
  refreshProfile: () => Promise<void>;
  handleGoogleSignIn: () => Promise<Profile | null>;
  handleEmailSignIn: (email: string, password: string) => Promise<Profile | null>;
  handleEmailRegister: (email: string, password: string, fullName: string) => Promise<Profile | null>;
  handlePasswordReset: (email: string) => Promise<void>;
  handleLogout: () => Promise<void>;
  claimAdmin: (setupCode?: string) => Promise<Profile>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [adminExists, setAdminExists] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBackendProfile = useCallback(async (user: User | null): Promise<Profile | null> => {
    if (!user) {
      setProfile(null);
      setAdminExists(true);
      return null;
    }
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not load account profile.');
      }
      const data = await res.json();
      setProfile(data.profile);
      setAdminExists(Boolean(data.adminExists));
      setError(null);
      return data.profile as Profile;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to connect to server.';
      setError(message);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await fetchBackendProfile(user);
      setLoading(false);
    });
    return () => unsub();
  }, [fetchBackendProfile]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await fetchBackendProfile(auth.currentUser);
    }
  }, [fetchBackendProfile]);

  const handleGoogleSignIn = useCallback(async () => {
    setError(null);
    const cred = await signInWithGoogle();
    setFirebaseUser(cred.user);
    return fetchBackendProfile(cred.user);
  }, [fetchBackendProfile]);

  const handleEmailSignIn = useCallback(
    async (email: string, password: string) => {
      setError(null);
      const cred = await signInWithEmail(email, password);
      setFirebaseUser(cred.user);
      return fetchBackendProfile(cred.user);
    },
    [fetchBackendProfile]
  );

  const handleEmailRegister = useCallback(
    async (email: string, password: string, fullName: string) => {
      setError(null);
      const cred = await registerWithEmail(email, password, fullName);
      setFirebaseUser(cred.user);
      return fetchBackendProfile(cred.user);
    },
    [fetchBackendProfile]
  );

  const handlePasswordReset = useCallback(async (email: string) => {
    setError(null);
    await resetPasswordEmail(email);
  }, []);

  const handleLogout = useCallback(async () => {
    await logOut();
    setFirebaseUser(null);
    setProfile(null);
  }, []);

  const claimAdmin = useCallback(async (setupCode?: string) => {
    const res = await authFetch('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify({ setupCode: setupCode ?? '' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Could not initialize administrator role.');
    }
    setProfile(data.profile);
    setAdminExists(true);
    return data.profile as Profile;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        adminExists,
        loading,
        error,
        refreshProfile,
        handleGoogleSignIn,
        handleEmailSignIn,
        handleEmailRegister,
        handlePasswordReset,
        handleLogout,
        claimAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
