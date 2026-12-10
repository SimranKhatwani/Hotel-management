import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, Building2, Shield, RefreshCw, UserCheck } from 'lucide-react';
import { useSuperAdminAuth } from '../context/SuperAdminAuthContext';
import { listPlatformUsers, listTenants, updatePlatformUserStatus } from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import {
  BackendStatusBadge,
  PageErrorState,
  PageLoadingState,
  formatIsoDateTime,
} from '../components/SuperAdminComponents';

const ACCOUNT_TYPE_LABELS = {
  SUPER_ADMIN: 'Super Admin',
  TENANT_USER: 'Hotel Staff / Owner',
  CUSTOMER: 'Customer',
};

export default function UsersPage() {
  const { user: currentUser } = useSuperAdminAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [users, setUsers] = useState([]);
  const [tenants, setTenants] = useState([]);

  const [search, setSearch] = useState('');
  const [accountTypeFilter, setAccountTypeFilter] = useState('ALL');
  const [tenantFilter, setTenantFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usersRes, tenantsRes] = await Promise.all([
        listPlatformUsers({ limit: 200 }),
        listTenants({ limit: 100 }),
      ]);
      setUsers(usersRes?.users || []);
      setTenants(tenantsRes?.tenants || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load platform users.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const counts = useMemo(() => {
    let staffCount = 0;
    let customerCount = 0;
    let activeCount = 0;
    for (const u of users) {
      if (u.accountType === 'TENANT_USER') staffCount += 1;
      if (u.accountType === 'CUSTOMER') customerCount += 1;
      if (String(u.status || '').toUpperCase() === 'ACTIVE') activeCount += 1;
    }
    return {
      total: users.length,
      staff: staffCount,
      customers: customerCount,
      active: activeCount,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (accountTypeFilter !== 'ALL' && u.accountType !== accountTypeFilter) return false;
      if (statusFilter !== 'ALL' && String(u.status || '').toUpperCase() !== statusFilter) return false;
      if (tenantFilter !== 'ALL') {
        const linkedTenantIds = (u.tenants || []).map((t) => String(t._id));
        if (!linkedTenantIds.includes(String(tenantFilter))) return false;
      }
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.phone || '').toLowerCase().includes(q) ||
        String(u.tenantName || '').toLowerCase().includes(q) ||
        String(u.roleLabel || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, accountTypeFilter, tenantFilter, statusFilter]);

  const handleToggleStatus = async (targetUser) => {
    if (!targetUser?._id || targetUser._id === currentUser?._id) return;
    const currentStatus = String(targetUser.status || '').toUpperCase();
    const nextStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyId(targetUser._id);
    setError('');
    try {
      const res = await updatePlatformUserStatus(targetUser._id, nextStatus);
      const updated = res?.user;
      setUsers((prev) =>
        prev.map((entry) =>
          entry._id === targetUser._id ? { ...entry, ...(updated || {}), status: nextStatus } : entry
        )
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update user status.'));
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <PageLoadingState label="Loading application users..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-medium text-[#1C1917]">Application Users</h1>
          <p className="text-sm text-[#57534E]">
            All registered accounts across the platform along with their associated hotel tenant and role.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#E6E0D4] bg-white hover:bg-[#FAF8F4] text-[#44403C] rounded-lg cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Users
        </button>
      </div>

      {error && <PageErrorState message={error} onRetry={loadData} />}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
            <span>Total Users</span>
            <Users className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1C1917] mt-1.5 tabular-nums">
            {counts.total}
          </div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
            <span>Hotel Staff / Owners</span>
            <Building2 className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1C1917] mt-1.5 tabular-nums">
            {counts.staff}
          </div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
            <span>Customers</span>
            <UserCheck className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1C1917] mt-1.5 tabular-nums">
            {counts.customers}
          </div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] font-medium">
            <span>Active Accounts</span>
            <Shield className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium text-[#173F35] mt-1.5 tabular-nums">
            {counts.active}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by user name, email, phone, or tenant name..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#B6914F]"
          />
        </div>
        <select
          value={accountTypeFilter}
          onChange={(e) => setAccountTypeFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#B6914F]"
        >
          <option value="ALL">All Account Types</option>
          <option value="TENANT_USER">Hotel Staff / Owners</option>
          <option value="CUSTOMER">Customers</option>
          <option value="SUPER_ADMIN">Super Admins</option>
        </select>
        <div className="flex gap-2">
          <select
            value={tenantFilter}
            onChange={(e) => setTenantFilter(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#B6914F]"
          >
            <option value="ALL">All Tenants</option>
            {tenants.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#DED8CE] rounded-lg focus:outline-none focus:border-[#B6914F]"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold">User</th>
                <th className="text-left px-5 py-3.5 font-semibold">Account Type</th>
                <th className="text-left px-5 py-3.5 font-semibold">Tenant Name</th>
                <th className="text-left px-5 py-3.5 font-semibold">Role</th>
                <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                <th className="text-left px-5 py-3.5 font-semibold">Last Login</th>
                <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE1]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-[#78716C]">
                    No users match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = String(u._id) === String(currentUser?._id);
                  const isActive = String(u.status || '').toUpperCase() === 'ACTIVE';
                  const tenantList = Array.isArray(u.tenants) ? u.tenants : [];
                  return (
                    <tr key={u._id} className="hover:bg-[#FAF8F4]/60">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#1C1917]">{u.name || 'Unnamed User'}</div>
                        <div className="text-xs text-[#6B655C]">
                          {u.email}
                          {u.phone ? ` · ${u.phone}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-medium border ${
                            u.accountType === 'SUPER_ADMIN'
                              ? 'bg-[#181512] text-[#E7CFA0] border-[#181512]'
                              : u.accountType === 'TENANT_USER'
                              ? 'bg-[#F8F1E3] text-[#7A5D28] border-[#E7D7B7]'
                              : 'bg-[#F4F2ED] text-[#44403C] border-[#E2DDD2]'
                          }`}
                        >
                          {ACCOUNT_TYPE_LABELS[u.accountType] || u.accountType}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {tenantList.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {tenantList.map((t) => (
                              <Link
                                key={t._id}
                                to={`/sd/tenants/${t._id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E6E0D4] text-xs font-medium text-[#1C1917] hover:border-[#B6914F] hover:text-[#7A5D28] transition-colors"
                              >
                                <Building2 className="w-3 h-3 text-[#B6914F]" />
                                <span>{t.name}</span>
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-[#6B655C]">{u.tenantName || '—'}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#44403C] font-medium">
                        {u.roleLabel || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <BackendStatusBadge status={u.status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#6B655C] tabular-nums">
                        {u.lastLoginAt ? formatIsoDateTime(u.lastLoginAt) : `Joined ${formatIsoDateTime(u.createdAt)}`}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isSelf ? (
                          <span className="text-[11px] text-[#78716C] italic">Current session</span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === u._id}
                            onClick={() => handleToggleStatus(u)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer disabled:opacity-50 ${
                              isActive
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'
                            }`}
                          >
                            {busyId === u._id ? 'Updating...' : isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
