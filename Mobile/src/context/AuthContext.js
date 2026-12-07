import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/hotelApi';
import { getRefreshToken, saveTokens, sessionStorage } from '../services/apiClient';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function normalizedAccountType(value) {
  return String(value || '').toUpperCase();
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await sessionStorage.read();
        if (!saved) return;
        const current = await authApi.me();
        const currentUser = current?.user || current;
        const restored = { ...saved, user: currentUser || saved.user };
        if (active) setSession(restored);
        await sessionStorage.save(restored);
      } catch {
        await sessionStorage.clear();
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => { active = false; };
  }, []);

  async function signIn(userType, email, password) {
    const result = await authApi.login(email.trim(), password);
    const user = result?.user;
    const accountType = normalizedAccountType(user?.accountType);
    if (accountType === 'SUPER_ADMIN') {
      throw new Error('Super Admin access is web-only. Use the hotel staff account for this app.');
    }
    const expected = userType === 'customer' ? 'CUSTOMER' : 'TENANT_USER';
    if (accountType !== expected) {
      throw new Error(userType === 'customer'
        ? 'This account is not a customer account. Choose Hotel Admin / Staff instead.'
        : 'This account is not a hotel staff account. Choose Customer instead.');
    }
    if (!result.accessToken || !result.refreshToken) throw new Error('The server did not issue mobile session tokens.');

    const memberships = Array.isArray(result.memberships) ? result.memberships : [];
    const activeMembership = accountType === 'TENANT_USER' && memberships.length === 1 ? memberships[0] : null;
    const branches = activeMembership?.assignedBranches || [];
    const activeBranch = branches.length === 1 ? branches[0].branch : null;
    const nextSession = {
      user,
      accountType,
      memberships,
      activeMembership,
      activeBranch,
    };
    await saveTokens(result.accessToken, result.refreshToken);
    await sessionStorage.save(nextSession);
    setSession(nextSession);
  }

  async function selectScope(activeMembership, activeBranch) {
    const nextSession = { ...session, activeMembership, activeBranch: activeBranch || null };
    await sessionStorage.save(nextSession);
    setSession(nextSession);
  }

  async function logout() {
    const refreshToken = await getRefreshToken();
    try { await authApi.logout(refreshToken); } catch { /* Local session is cleared regardless. */ }
    await sessionStorage.clear();
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, booting, signIn, selectScope, logout }}>
      {children}
    </AuthContext.Provider>
  );
}