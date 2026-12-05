import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';

export default function PlatformUsersPage() {
  const { state, togglePlatformUserStatus } = useHotelSaaS();
  const [search, setSearch] = useState('');

  const filtered = state.platformUsers.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Users &amp; Hotel Owners</h1>
          <p className="text-sm text-slate-500">
            Activate or deactivate owner and customer accounts across the SaaS network.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user or role..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">User</th>
                <th className="text-left px-5 py-3">Role</th>
                <th className="text-left px-5 py-3">Tenant Scope</th>
                <th className="text-left px-5 py-3">Last Login</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => {
                const hotel = state.hotels.find((h) => h.id === u.tenantId);
                return (
                  <tr key={u.id}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{u.name}</div>
                      <div className="text-xs font-mono text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-5 py-3 text-xs font-medium">{u.role}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {u.tenantId === 'ALL' ? 'Platform-Wide' : hotel?.name || u.tenantId}
                    </td>
                    <td className="px-5 py-3 text-xs tabular-nums text-slate-500">{u.lastLogin}</td>
                    <td className="px-5 py-3"><StatusBadge status={u.active ? 'Active' : 'Inactive'} /></td>
                    <td className="px-5 py-3 text-right">
                      {u.role !== 'Super Admin' && (
                        <button
                          type="button"
                          onClick={() => togglePlatformUserStatus(u.id)}
                          className="px-3 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          {u.active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
