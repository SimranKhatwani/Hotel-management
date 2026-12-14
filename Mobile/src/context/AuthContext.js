import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi, hotelApi, staffApi } from '../services/hotelApi';
import { getAccessToken, getRefreshToken, saveTokens, sessionStorage } from '../services/apiClient';
import { createMobileSocket } from '../services/socketClient';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function normalizedAccountType(value) {
  return String(value || '').toUpperCase();
}

async function resolveAdminScope(activeMembership, existingBranch = null) {
  if (!activeMembership) return { activeBranch: null, availableBranches: [] };
  const assigned = (activeMembership.assignedBranches || []).map((entry) => entry.branch).filter(Boolean);
  if (assigned.length > 0) {
    const activeBranch = (existingBranch && assigned.find((b) => b._id === existingBranch._id))
      || (assigned.length === 1 ? assigned[0] : existingBranch);
    return { activeBranch, availableBranches: assigned };
  }
  try {
    const res = await staffApi.branches();
    const branches = res?.branches || [];
    const activeBranch = (existingBranch && branches.find((b) => b._id === existingBranch._id))
      || branches[0]
      || null;
    return { activeBranch, availableBranches: branches };
  } catch {
    return { activeBranch: existingBranch, availableBranches: [] };
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(true);
  const [liveEventCount, setLiveEventCount] = useState(0);
  const [latestNotification, setLatestNotification] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUnreadCount = async (currentSession = session) => {
    if (!currentSession?.user) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const res = currentSession.accountType === 'CUSTOMER'
        ? await hotelApi.notifications({ isRead: 'false', limit: 1 })
        : await staffApi.notifications({ isRead: 'false', limit: 1 });
      const count = res?.unreadCount ?? res?.pagination?.total ?? (res?.notifications || []).filter((n) => !n.isRead).length;
      setUnreadNotifications(Number(count || 0));
    } catch {
      // Ignore background count lookup errors
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await sessionStorage.read();
        if (!saved) return;
        const current = await authApi.me();
        const currentUser = current?.user || current;
        const memberships = Array.isArray(current?.memberships) ? current.memberships : saved.memberships || [];
        const activeMembership = saved.activeMembership
          ? (memberships.find((m) => m.membershipId === saved.activeMembership.membershipId) || memberships[0] || saved.activeMembership)
          : (normalizedAccountType(currentUser?.accountType) === 'TENANT_USER' && memberships.length === 1 ? memberships[0] : null);
        let scope = { activeBranch: saved.activeBranch || null, availableBranches: saved.availableBranches || [] };
        if (normalizedAccountType(currentUser?.accountType) === 'TENANT_USER' && activeMembership) {
          scope = await resolveAdminScope(activeMembership, saved.activeBranch || null);
        }
        const restored = {
          ...saved,
          user: currentUser || saved.user,
          memberships,
          activeMembership,
          activeBranch: scope.activeBranch,
          availableBranches: scope.availableBranches,
        };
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

  useEffect(() => {
    let socket = null;
    let fallbackTimer = null;
    let active = true;
    (async () => {
      if (!session?.user?._id) {
        setUnreadNotifications(0);
        return;
      }
      refreshUnreadCount(session);
      const token = await getAccessToken();
      if (!active || !token) return;
      socket = createMobileSocket({
        token,
        tenantId: session?.activeMembership?.tenant?._id || null,
      });
      if (!socket) return;

      const bump = () => setLiveEventCount((c) => c + 1);
      socket.on('notification:new', ({ notification }) => {
        if (notification) setLatestNotification(notification);
        setUnreadNotifications((c) => c + 1);
        bump();
      });
      socket.on('booking:updated', bump);
      socket.on('room:updated', bump);
      socket.on('housekeeping:updated', bump);
      socket.on('maintenance:updated', bump);
      socket.on('payment:updated', bump);
      socket.on('folio:updated', bump);
      socket.on('website-content:updated', bump);
      socket.on('table-reservation:new', bump);
      socket.on('table-reservation:updated', bump);
      socket.on('menu:updated', bump);
      socket.on('dining-order:updated', bump);
      socket.on('connect', () => {
        if (fallbackTimer) {
          clearInterval(fallbackTimer);
          fallbackTimer = null;
        }
      });
      socket.on('disconnect', () => {
        if (!fallbackTimer && active) {
          fallbackTimer = setInterval(() => {
            refreshUnreadCount(session);
            bump();
          }, 45000);
        }
      });
      socket.on('reconnect', () => {
        refreshUnreadCount(session);
        bump();
      });
    })();
    return () => {
      active = false;
      if (fallbackTimer) clearInterval(fallbackTimer);
      if (socket) socket.disconnect();
    };
  }, [session?.user?._id, session?.accountType, session?.activeMembership?.tenant?._id]);

  async function signIn(email, password) {
    const result = await authApi.login(email.trim(), password);
    const user = result?.user;
    const accountType = normalizedAccountType(user?.accountType);
    if (accountType === 'SUPER_ADMIN') {
      throw new Error('Super Admin access is web-only. Please sign in through the web control plane.');
    }
    if (!['CUSTOMER', 'TENANT_USER'].includes(accountType)) {
      throw new Error('This account type is not supported in the mobile app.');
    }
    if (!result.accessToken || !result.refreshToken) throw new Error('The server did not issue mobile session tokens.');

    const memberships = Array.isArray(result.memberships) ? result.memberships : [];
    const activeMembership = accountType === 'TENANT_USER' && memberships.length === 1 ? memberships[0] : null;
    const branches = activeMembership?.assignedBranches || [];
    const initialBranch = branches.length === 1 ? branches[0].branch : null;
    const nextSession = {
      user,
      accountType,
      memberships,
      activeMembership,
      activeBranch: initialBranch,
      availableBranches: branches.map((b) => b.branch).filter(Boolean),
    };
    await saveTokens(result.accessToken, result.refreshToken);
    await sessionStorage.save(nextSession);

    if (accountType === 'TENANT_USER' && activeMembership) {
      const scope = await resolveAdminScope(activeMembership, initialBranch);
      nextSession.activeBranch = scope.activeBranch;
      nextSession.availableBranches = scope.availableBranches;
      await sessionStorage.save(nextSession);
    }

    setSession(nextSession);
  }

  async function selectScope(activeMembership, activeBranch) {
    const scope = await resolveAdminScope(activeMembership, activeBranch || null);
    const nextSession = {
      ...session,
      activeMembership,
      activeBranch: scope.activeBranch,
      availableBranches: scope.availableBranches,
    };
    await sessionStorage.save(nextSession);
    setSession(nextSession);
  }

  async function logout() {
    const refreshToken = await getRefreshToken();
    try { await authApi.logout(refreshToken); } catch { /* Local session is cleared regardless. */ }
    await sessionStorage.clear();
    setUnreadNotifications(0);
    setLatestNotification(null);
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{
      session,
      booting,
      liveEventCount,
      latestNotification,
      unreadNotifications,
      refreshUnreadCount,
      signIn,
      selectScope,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}