import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { StaffPermissions, StaffProfile, StaffRole } from '../types/store';

interface AdminAuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  ownerBootstrapped: boolean | null;
  staffProfile: StaffProfile | null;
  staffRole: StaffRole | null;
  staffPermissions: StaffPermissions | null;
  authError: string | null;
  loadingStaff: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  claimOwner: (fullName: string) => Promise<void>;
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
  refreshStaffSession: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [ownerBootstrapped, setOwnerBootstrapped] = useState<boolean | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [staffPermissions, setStaffPermissions] = useState<StaffPermissions | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingStaff, setLoadingStaff] = useState(false);

  const checkBootstrapStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/bootstrap-status');
      if (res.ok) {
        const data = await res.json();
        setOwnerBootstrapped(Boolean(data.ownerBootstrapped));
      }
    } catch {
      // Ignore transient bootstrap check error
    }
  }, []);

  const apiFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const currentUser = auth.currentUser;
      const token = currentUser ? await currentUser.getIdToken() : '';
      const headers = new Headers(options.headers || {});
      if (token) headers.set('Authorization', `Bearer ${token}`);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...options, headers });
    },
    []
  );

  const loadStaffMe = useCallback(async (user: User | null) => {
    await checkBootstrapStatus();
    if (!user) {
      setStaffProfile(null);
      setStaffRole(null);
      setStaffPermissions(null);
      setAuthError(null);
      return;
    }

    setLoadingStaff(true);
    setAuthError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setStaffProfile(null);
        setStaffRole(null);
        setStaffPermissions(null);
        setAuthError(data.error || 'Access denied.');
        return;
      }
      setStaffProfile(data.profile);
      setStaffRole(data.role);
      setStaffPermissions(data.permissions);
    } catch {
      setAuthError('Unable to verify staff session.');
    } finally {
      setLoadingStaff(false);
    }
  }, [checkBootstrapStatus]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      loadStaffMe(user);
    });
    return () => unsub();
  }, [loadStaffMe]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    await signInWithPopup(auth, googleAuthProvider);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setStaffProfile(null);
    setStaffRole(null);
    setStaffPermissions(null);
    setAuthError(null);
  }, []);

  const claimOwner = useCallback(
    async (fullName: string) => {
      setAuthError(null);
      const res = await apiFetch('/api/admin/bootstrap-owner', {
        method: 'POST',
        body: JSON.stringify({ fullName }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Owner claim failed.');
      }
      await loadStaffMe(auth.currentUser);
    },
    [apiFetch, loadStaffMe]
  );

  const refreshStaffSession = useCallback(async () => {
    await loadStaffMe(auth.currentUser);
  }, [loadStaffMe]);

  return (
    <AdminAuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        ownerBootstrapped,
        staffProfile,
        staffRole,
        staffPermissions,
        authError,
        loadingStaff,
        signInWithGoogle,
        logout,
        claimOwner,
        apiFetch,
        refreshStaffSession,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
