import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearSuperAdminSession,
  extractApiErrorMessage,
  getAccessToken,
  getRememberPreference,
  refreshSuperAdminToken,
  registerSessionExpiredHandler,
  setAccessToken,
} from '../services/apiClient';
import {
  fetchCurrentAuthUser,
  loginSuperAdminApi,
  logoutAuthApi,
} from '../services/superAdminApi';

const SuperAdminAuthContext = createContext(null);

function isAuthorizedSuperAdmin(mePayload) {
  const user = mePayload?.user;
  const roleCode = mePayload?.role?.code?.toUpperCase();
  return user?.accountType === 'SUPER_ADMIN' && roleCode === 'SUPER_ADMIN';
}

export function SuperAdminAuthProvider({ children }) {
  const [authState, setAuthState] = useState({
    status: 'checking', // 'checking' | 'authenticated' | 'unauthenticated' | 'forbidden'
    user: null,
    role: null,
    permissions: [],
    error: null,
  });

  const hydrateSession = useCallback(async () => {
    setAuthState((prev) => ({ ...prev, status: 'checking', error: null }));

    const existingToken = getAccessToken();
    const rememberPref = getRememberPreference();

    if (!existingToken && rememberPref === 'false') {
      setAuthState({
        status: 'unauthenticated',
        user: null,
        role: null,
        permissions: [],
        error: null,
      });
      return;
    }

    try {
      if (!existingToken) {
        await refreshSuperAdminToken();
      }

      const mePayload = await fetchCurrentAuthUser();
      if (!isAuthorizedSuperAdmin(mePayload)) {
        clearSuperAdminSession();
        setAuthState({
          status: 'forbidden',
          user: mePayload?.user || null,
          role: mePayload?.role || null,
          permissions: [],
          error: `Access denied: ${mePayload?.user?.accountType || 'Non-Super Admin'} accounts are not permitted in the Super Admin control plane.`,
        });
        return;
      }

      setAuthState({
        status: 'authenticated',
        user: mePayload.user,
        role: mePayload.role,
        permissions: Array.isArray(mePayload.permissions) ? mePayload.permissions : [],
        error: null,
      });
    } catch {
      clearSuperAdminSession();
      setAuthState({
        status: 'unauthenticated',
        user: null,
        role: null,
        permissions: [],
        error: null,
      });
    }
  }, []);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    return registerSessionExpiredHandler(() => {
      setAuthState({
        status: 'unauthenticated',
        user: null,
        role: null,
        permissions: [],
        error: 'Your Super Admin session expired. Please sign in again.',
      });
    });
  }, []);

  const login = useCallback(async ({ email, password, rememberMe = false }) => {
    const loginPayload = await loginSuperAdminApi({
      email: String(email || '').trim(),
      password,
    });

    if (loginPayload?.user?.accountType !== 'SUPER_ADMIN') {
      try {
        await logoutAuthApi();
      } catch {
        // Ignore cleanup failure
      }
      clearSuperAdminSession();
      const accountType = loginPayload?.user?.accountType || 'UNKNOWN';
      const errMsg = `Access denied: '${accountType}' accounts cannot access the Super Admin portal.`;
      setAuthState({
        status: 'unauthenticated',
        user: null,
        role: null,
        permissions: [],
        error: errMsg,
      });
      return { ok: false, forbidden: true, message: errMsg };
    }

    setAccessToken(loginPayload.accessToken, Boolean(rememberMe));

    try {
      const mePayload = await fetchCurrentAuthUser();
      if (!isAuthorizedSuperAdmin(mePayload)) {
        clearSuperAdminSession();
        const errMsg = 'Access denied: backend authorization rejected Super Admin privileges.';
        setAuthState({
          status: 'unauthenticated',
          user: null,
          role: null,
          permissions: [],
          error: errMsg,
        });
        return { ok: false, forbidden: true, message: errMsg };
      }

      setAuthState({
        status: 'authenticated',
        user: mePayload.user,
        role: mePayload.role,
        permissions: Array.isArray(mePayload.permissions) ? mePayload.permissions : [],
        error: null,
      });
      return { ok: true, user: mePayload.user };
    } catch (err) {
      clearSuperAdminSession();
      const errMsg = extractApiErrorMessage(err, 'Failed to verify Super Admin session.');
      setAuthState({
        status: 'unauthenticated',
        user: null,
        role: null,
        permissions: [],
        error: errMsg,
      });
      return { ok: false, message: errMsg };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutAuthApi();
    } catch {
      // Ensure local session clears even if backend logout call fails
    } finally {
      clearSuperAdminSession();
      setAuthState({
        status: 'unauthenticated',
        user: null,
        role: null,
        permissions: [],
        error: null,
      });
    }
  }, []);

  const updateAuthenticatedUser = useCallback((updatedUser) => {
    if (!updatedUser) return;
    setAuthState((prev) => ({
      ...prev,
      user: prev.user ? { ...prev.user, ...updatedUser } : updatedUser,
    }));
  }, []);

  return (
    <SuperAdminAuthContext.Provider
      value={{
        ...authState,
        isAuthenticated: authState.status === 'authenticated',
        isChecking: authState.status === 'checking',
        isForbidden: authState.status === 'forbidden',
        login,
        logout,
        refreshSession: hydrateSession,
        updateAuthenticatedUser,
      }}
    >
      {children}
    </SuperAdminAuthContext.Provider>
  );
}

export function useSuperAdminAuth() {
  const ctx = useContext(SuperAdminAuthContext);
  if (!ctx) {
    throw new Error('useSuperAdminAuth must be used inside SuperAdminAuthProvider');
  }
  return ctx;
}
