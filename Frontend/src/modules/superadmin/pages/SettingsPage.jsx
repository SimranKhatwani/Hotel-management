import React, { useCallback, useEffect, useState } from 'react';
import { Save, Loader2, ShieldCheck, Users, ScrollText, RefreshCw } from 'lucide-react';
import { useSuperAdminAuth } from '../context/SuperAdminAuthContext';
import {
  listAuditLogs,
  listPlatformUsers,
  updateMyProfile,
  updatePlatformUserStatus,
} from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import { isValidMobileNumber, sanitizeMobileNumber } from '../../../utils/mobileNumber';
import {
  PageErrorState,
  PageLoadingState,
  formatIsoDateTime,
} from '../components/SuperAdminComponents';

export default function SettingsPage() {
  const { user, role, permissions, updateAuthenticatedUser } = useSuperAdminAuth();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: sanitizeMobileNumber(user?.phone),
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [users, setUsers] = useState([]);
  const [accountTypeFilter, setAccountTypeFilter] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState('');
  const [statusBusyId, setStatusBusyId] = useState('');

  useEffect(() => {
    setProfileForm({
      name: user?.name || '',
      phone: sanitizeMobileNumber(user?.phone),
    });
  }, [user]);

  const loadGovernanceData = useCallback(async () => {
    setLoadingData(true);
    setDataError('');
    try {
      const userParams = { limit: 50 };
      if (accountTypeFilter) userParams.accountType = accountTypeFilter;

      const [usersRes, logsRes] = await Promise.all([
        listPlatformUsers(userParams),
        listAuditLogs({ limit: 15 }),
      ]);
      setUsers(usersRes?.users || []);
      setAuditLogs(logsRes?.logs || []);
    } catch (err) {
      setDataError(extractApiErrorMessage(err, 'Failed to load platform governance settings.'));
    } finally {
      setLoadingData(false);
    }
  }, [accountTypeFilter]);

  useEffect(() => {
    loadGovernanceData();
  }, [loadGovernanceData]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!isValidMobileNumber(profileForm.phone, { optional: true })) {
      setProfileError('Enter a mobile number with exactly 10 digits.');
      return;
    }
    setProfileError('');
    setProfileMessage('');
    setProfileSaving(true);
    try {
      const res = await updateMyProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim() || null,
      });
      if (res?.user) {
        updateAuthenticatedUser(res.user);
      }
      setProfileMessage('Super Admin profile updated successfully.');
    } catch (err) {
      setProfileError(extractApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUserStatusChange = async (targetUser, nextStatus) => {
    setStatusBusyId(targetUser._id);
    setDataError('');
    try {
      const res = await updatePlatformUserStatus(targetUser._id, nextStatus);
      const updated = res?.user;
      setUsers((prev) =>
        prev.map((u) => (u._id === targetUser._id ? updated || { ...u, status: nextStatus } : u))
      );
    } catch (err) {
      setDataError(extractApiErrorMessage(err, 'Failed to update user status.'));
    } finally {
      setStatusBusyId('');
    }
  };

  return (
    <div className="space-y-8 max-w-6xl">
      <div>
        <h1 className="font-serif text-2xl font-medium text-[#1C1917]">Super Admin Settings</h1>
        <p className="text-sm text-[#57534E]">
          Manage your Super Admin profile, inspect role permissions, govern platform accounts, and review audit logs.
        </p>
      </div>

      {/* Profile & Role Security */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleProfileSave}
          className="lg:col-span-7 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
            <ShieldCheck className="w-4 h-4 text-[#B6914F]" />
            <span>Administrator Profile</span>
          </div>

          {profileMessage && (
            <div className="p-3 rounded-lg bg-[#EEF6F2] border border-[#C5DED2] text-xs text-[#173F35]">
              {profileMessage}
            </div>
          )}
          {profileError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {profileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Full Name *</label>
              <input
                type="text"
                required
                minLength={2}
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Phone</label>
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                title="Enter exactly 10 digits"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: sanitizeMobileNumber(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3 py-2 text-sm border border-[#EFECE4] rounded-lg bg-[#FAF8F4] text-[#78716C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Account Type</label>
              <input
                type="text"
                disabled
                value={user?.accountType || 'SUPER_ADMIN'}
                className="w-full px-3 py-2 text-sm font-mono border border-[#EFECE4] rounded-lg bg-[#FAF8F4] text-[#78716C]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={profileSaving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {profileSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Save Profile
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-3">
          <h2 className="font-serif text-lg font-medium text-[#1C1917]">Active Authorization Scope</h2>
          <div className="text-xs text-[#57534E] space-y-1">
            <div>
              Role: <span className="font-mono font-semibold text-[#1C1917]">{role?.code || 'SUPER_ADMIN'}</span>
            </div>
            <div>
              Last Login: <span className="text-[#1C1917]">{formatIsoDateTime(user?.lastLoginAt)}</span>
            </div>
            <div>
              Granted Permissions: <span className="font-mono font-semibold">{permissions.length}</span>
            </div>
          </div>
          <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5 pt-2 border-t border-[#EFECE4]">
            {permissions.map((perm) => (
              <span
                key={perm}
                className="px-2 py-0.5 rounded bg-[#FAF8F4] border border-[#E6E0D4] font-mono text-[10px] text-[#44403C]"
              >
                {perm}
              </span>
            ))}
          </div>
        </div>
      </div>

      {loadingData ? (
        <PageLoadingState label="Loading Users & Audit Logs..." />
      ) : dataError ? (
        <PageErrorState message={dataError} onRetry={loadGovernanceData} />
      ) : (
        <>
          {/* Platform Users */}
          <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#B6914F]" />
                <h2 className="font-serif text-lg font-medium">Platform User Governance</h2>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={accountTypeFilter}
                  onChange={(e) => setAccountTypeFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-[#DED8CE] rounded-lg bg-white"
                >
                  <option value="">All Account Types</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  <option value="TENANT_USER">TENANT_USER</option>
                  <option value="CUSTOMER">CUSTOMER</option>
                </select>
                <button
                  type="button"
                  onClick={loadGovernanceData}
                  className="p-1.5 rounded-lg border border-[#DED8CE] hover:bg-[#FAF8F4] cursor-pointer"
                  aria-label="Refresh users"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium">User</th>
                    <th className="text-left px-5 py-3 font-medium">Account Type</th>
                    <th className="text-left px-5 py-3 font-medium">Status</th>
                    <th className="text-right px-5 py-3 font-medium">Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {users.map((u) => {
                    const isSelf = u._id === user?._id;
                    return (
                      <tr key={u._id}>
                        <td className="px-5 py-3">
                          <div className="font-semibold text-[#1C1917]">{u.name}</div>
                          <div className="text-xs text-[#78716C]">{u.email}</div>
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-[#44403C]">
                          {u.accountType}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                              u.status === 'ACTIVE'
                                ? 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]'
                                : 'bg-[#FBF0F0] text-[#881337] border-[#ECC8CE]'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {isSelf ? (
                            <span className="text-[11px] text-[#78716C]">Current Session</span>
                          ) : (
                            <select
                              disabled={statusBusyId === u._id}
                              value={u.status}
                              onChange={(e) => handleUserStatusChange(u, e.target.value)}
                              className="px-2.5 py-1 text-xs border border-[#DED8CE] rounded-lg bg-white"
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="INACTIVE">INACTIVE</option>
                              <option value="BLOCKED">BLOCKED</option>
                            </select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Logs */}
          <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center gap-2">
              <ScrollText className="w-4 h-4 text-[#B6914F]" />
              <h2 className="font-serif text-lg font-medium">Recent Platform Audit Logs</h2>
            </div>
            <div className="divide-y divide-[#EFECE4]">
              {auditLogs.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-[#78716C]">
                  No audit logs available.
                </div>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log._id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#542B32] mr-2">
                        {log.action}
                      </span>
                      <span className="text-[#1C1917]">{log.entityType}</span>
                      {log.userId?.email && (
                        <span className="text-[#78716C]"> · {log.userId.email}</span>
                      )}
                    </div>
                    <span className="text-[#78716C]">{formatIsoDateTime(log.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
