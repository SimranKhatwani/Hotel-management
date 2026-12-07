import React, { useState } from 'react';
import { Search, Download } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { exportToCSV } from '../../utils/hotelLogic';

export default function AuditLogsPage() {
  const { state, showToast } = useHotelSaaS();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const filtered = state.auditLogs.filter((log) => {
    const matchesRole = roleFilter === 'ALL' || log.role === roleFilter;
    const q = search.toLowerCase();
    const matchesQuery =
      !q ||
      log.actor.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.target.toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  const handleExport = () => {
    exportToCSV('westays-audit-logs.csv', filtered);
    showToast('Audit log exported to CSV.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Audit Logs</h1>
          <p className="text-sm text-slate-500">
            Immutable governance trail across tenant provisioning, plan upgrades, and CMS updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor or action..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          >
            <option value="ALL">All Roles</option>
            <option value="Super Admin">Super Admin</option>
            <option value="Hotel Admin">Hotel Admin</option>
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Timestamp</th>
                <th className="text-left px-5 py-3">Actor</th>
                <th className="text-left px-5 py-3">Role</th>
                <th className="text-left px-5 py-3">Action</th>
                <th className="text-left px-5 py-3">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-800">{log.actor}</td>
                  <td className="px-5 py-3 text-xs font-medium text-slate-700">{log.role}</td>
                  <td className="px-5 py-3 text-sm font-medium text-slate-900">{log.action}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">{log.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
