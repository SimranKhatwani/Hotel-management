import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Pencil } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import PasswordInput from '../../components/common/PasswordInput';
import { sanitizeMobileNumber } from '../../utils/mobileNumber';

const DEPARTMENTS = ['Reception', 'Housekeeping', 'Accounts', 'Restaurant', 'Maintenance', 'Management'];

export default function StaffPage() {
  const { tenant, plan } = useOutletContext();
  const { state, saveEmployee } = useHotelSaaS();

  const staff = state.employees.filter((e) => e.tenantId === tenant.id);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    id: null,
    name: '',
    email: '',
    phone: '',
    department: 'Reception',
    role: '',
    active: true,
    roleId: '',
    password: '',
    permissions: ['reservations', 'frontDesk'],
  });

  const filtered = staff.filter((s) => deptFilter === 'ALL' || s.department === deptFilter);
  const activeCount = staff.filter((s) => s.active).length;

  const openAdd = () => {
    const assignableRoles = (state.roles || []).filter(
      (r) => r.code !== 'TENANT_OWNER' && r.code !== 'SUPER_ADMIN' && r.code !== 'CUSTOMER'
    );
    setForm({
      id: null,
      name: '',
      email: '',
      phone: '',
      department: 'Reception',
      role: assignableRoles[0]?.name || 'Duty Receptionist',
      roleId: assignableRoles[0]?._id || '',
      password: '',
      active: true,
      permissions: ['reservations', 'frontDesk'],
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const res = await saveEmployee(tenant.id, form);
    if (res.ok) setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Team &amp; Permissions
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Staff Management
          </h1>
          <p className="text-sm text-[#57534E] mt-1 tabular-nums">
            {activeCount} of {plan?.staffLimit || '∞'} active staff seats used on {plan?.name} plan.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Onboard Staff
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {['ALL', ...DEPARTMENTS].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDeptFilter(d)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              deptFilter === d
                ? 'bg-[#542B32] text-white border-[#542B32]'
                : 'bg-white text-[#57534E] border-[#E6E0D4] hover:text-[#1C1917]'
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold">Employee</th>
                <th className="text-left px-5 py-3.5 font-semibold">Department</th>
                <th className="text-left px-5 py-3.5 font-semibold">Role</th>
                <th className="text-left px-5 py-3.5 font-semibold">Permissions</th>
                <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE1]">
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{s.name}</div>
                    <div className="text-xs text-slate-500">{s.email} · {s.phone}</div>
                  </td>
                  <td className="px-5 py-3 text-xs font-medium">{s.department}</td>
                  <td className="px-5 py-3 text-xs">{s.role}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">{(s.permissions || []).join(', ')}</td>
                  <td className="px-5 py-3"><StatusBadge status={s.active ? 'Active' : 'Inactive'} /></td>
                  <td className="px-5 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForm({ ...s, phone: sanitizeMobileNumber(s.phone) });
                        setModalOpen(true);
                      }}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEmployee(tenant.id, { ...s, active: !s.active })}
                      className="px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      {s.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Staff Member' : 'Onboard Employee'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Full Name *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone</label>
              <input type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} title="Enter exactly 10 digits" value={form.phone} onChange={(e) => setForm({ ...form, phone: sanitizeMobileNumber(e.target.value) })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Department</label>
              <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
                {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Role *</label>
              {(state.roles || []).filter((r) => r.code !== 'TENANT_OWNER' && r.code !== 'SUPER_ADMIN' && r.code !== 'CUSTOMER').length > 0 ? (
                <select
                  value={form.roleId || ''}
                  onChange={(e) => {
                    const selected = state.roles.find((r) => r._id === e.target.value);
                    setForm({ ...form, roleId: e.target.value, role: selected?.name || form.role });
                  }}
                  className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                >
                  {(state.roles || [])
                    .filter((r) => r.code !== 'TENANT_OWNER' && r.code !== 'SUPER_ADMIN' && r.code !== 'CUSTOMER')
                    .map((r) => (
                      <option key={r._id} value={r._id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                </select>
              ) : (
                <input type="text" required value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              )}
            </div>
            {!form.id && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Initial Password (min 8 chars)</label>
                <PasswordInput
                  minLength={8}
                  value={form.password || ''}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Default: StaffPass@123"
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save Employee</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
