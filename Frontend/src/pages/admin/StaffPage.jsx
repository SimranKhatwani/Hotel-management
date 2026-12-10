import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Pencil, ShieldCheck, CheckSquare, Square, RotateCcw, Users } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import PasswordInput from '../../components/common/PasswordInput';
import { sanitizeMobileNumber } from '../../utils/mobileNumber';
import { ADMIN_MODULE_CATALOG } from '../../utils/adminModules';

const DEPARTMENTS = ['Reception', 'Housekeeping', 'Accounts', 'Restaurant', 'Maintenance', 'Management'];

const MODULE_GROUPS = ['Operations', 'Property & Rates', 'Guests & Revenue', 'Website Management', 'Platform & Team'];

export default function StaffPage() {
  const { tenant, plan } = useOutletContext();
  const { state, saveEmployee, updateStaffModules } = useHotelSaaS();

  const staff = state.employees.filter((e) => e.tenantId === tenant.id);
  const [activeSubTab, setActiveSubTab] = useState('directory');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedModules, setSelectedModules] = useState([]);
  const [savingModules, setSavingModules] = useState(false);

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

  const selectedMember = useMemo(() => {
    if (!staff.length) return null;
    return (
      staff.find((m) => m.id === selectedMemberId) ||
      staff.find((m) => String(m.roleCode || '').toUpperCase() !== 'TENANT_OWNER') ||
      staff[0]
    );
  }, [staff, selectedMemberId]);

  useEffect(() => {
    if (!selectedMember) return;
    if (!selectedMemberId) {
      setSelectedMemberId(selectedMember.id);
    }
    const isOwner = String(selectedMember.roleCode || '').toUpperCase() === 'TENANT_OWNER';
    if (isOwner) {
      setSelectedModules(ADMIN_MODULE_CATALOG.map((m) => m.key));
    } else if (Array.isArray(selectedMember.allowedModules)) {
      setSelectedModules(selectedMember.allowedModules);
    } else {
      setSelectedModules(
        selectedMember.defaultModules?.length
          ? selectedMember.defaultModules
          : ['dashboard']
      );
    }
  }, [selectedMember?.id, selectedMember?.allowedModules, selectedMember?.roleCode]);

  const openMemberPermissions = (member) => {
    setSelectedMemberId(member.id);
    setActiveSubTab('permissions');
  };

  const toggleModule = (key) => {
    if (!selectedMember || String(selectedMember.roleCode || '').toUpperCase() === 'TENANT_OWNER') return;
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleSaveModules = async () => {
    if (!selectedMember || savingModules) return;
    setSavingModules(true);
    await updateStaffModules(selectedMember.id, selectedModules);
    setSavingModules(false);
  };

  const handleResetToDefault = async () => {
    if (!selectedMember || savingModules) return;
    setSavingModules(true);
    await updateStaffModules(selectedMember.id, null);
    setSavingModules(false);
  };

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

  const isSelectedOwner = String(selectedMember?.roleCode || '').toUpperCase() === 'TENANT_OWNER';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Team &amp; Access Control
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

      {/* Staff Management Sub-Modules: Staff Directory | Permissions */}
      <div className="flex flex-wrap gap-2 border-b border-[#E6E0D4] pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('directory')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
            activeSubTab === 'directory'
              ? 'bg-[#542B32] text-white border-[#542B32]'
              : 'bg-white text-[#57534E] border-[#E6E0D4] hover:text-[#1C1917]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Staff Directory ({staff.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('permissions')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
            activeSubTab === 'permissions'
              ? 'bg-[#542B32] text-white border-[#542B32]'
              : 'bg-white text-[#57534E] border-[#E6E0D4] hover:text-[#1C1917]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          PERMISSIONS
        </button>
      </div>

      {activeSubTab === 'directory' && (
        <>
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
                    <th className="text-left px-5 py-3.5 font-semibold">Visible Modules</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                    <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE1]">
                  {filtered.map((s) => {
                    const isOwner = String(s.roleCode || '').toUpperCase() === 'TENANT_OWNER';
                    const visibleCount = isOwner
                      ? ADMIN_MODULE_CATALOG.length
                      : Array.isArray(s.allowedModules)
                      ? s.allowedModules.length
                      : (s.defaultModules || []).length;
                    return (
                      <tr key={s.id}>
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{s.name}</div>
                          <div className="text-xs text-slate-500">{s.email}{s.phone ? ` · ${s.phone}` : ''}</div>
                        </td>
                        <td className="px-5 py-3 text-xs font-medium">{s.department}</td>
                        <td className="px-5 py-3 text-xs">{s.role}</td>
                        <td className="px-5 py-3 text-xs">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F4] border border-[#E6E0D4] text-[#542B32] font-medium">
                            {isOwner
                              ? `All (${visibleCount})`
                              : Array.isArray(s.allowedModules)
                              ? `Custom (${visibleCount} of ${ADMIN_MODULE_CATALOG.length})`
                              : `Role Default (${visibleCount})`}
                          </span>
                        </td>
                        <td className="px-5 py-3"><StatusBadge status={s.active ? 'Active' : 'Inactive'} /></td>
                        <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openMemberPermissions(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E6E0D4] text-[#542B32] rounded hover:bg-[#FAF8F4] cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" /> Permissions
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setForm({ ...s, phone: sanitizeMobileNumber(s.phone) });
                              setModalOpen(true);
                            }}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer align-middle"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {!isOwner && (
                            <button
                              type="button"
                              onClick={() => saveEmployee(tenant.id, { ...s, active: !s.active })}
                              className="px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                            >
                              {s.active ? 'Deactivate' : 'Activate'}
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
        </>
      )}

      {activeSubTab === 'permissions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Panel: Team Member Picker */}
          <div className="lg:col-span-4 bg-white border border-[#E6E0D4] rounded-xl p-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)] space-y-3 h-fit">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#8A6A33] font-semibold">
                Select Staff Member
              </div>
              <p className="text-xs text-[#57534E] mt-0.5">
                Choose a member to configure which admin modules are visible to them.
              </p>
            </div>
            <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
              {staff.map((m) => {
                const isSelected = selectedMember?.id === m.id;
                const isOwner = String(m.roleCode || '').toUpperCase() === 'TENANT_OWNER';
                const modCount = isOwner
                  ? ADMIN_MODULE_CATALOG.length
                  : Array.isArray(m.allowedModules)
                  ? m.allowedModules.length
                  : (m.defaultModules || []).length;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#542B32] text-white border-[#542B32]'
                        : 'bg-[#FAF8F4] text-[#1C1917] border-[#E6E0D4] hover:border-[#C9BEA8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate">{m.name}</span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-white text-[#542B32] border border-[#E6E0D4]'
                        }`}
                      >
                        {modCount} modules
                      </span>
                    </div>
                    <div className={`text-xs mt-1 truncate ${isSelected ? 'text-white/80' : 'text-[#57534E]'}`}>
                      {m.role} · {m.email}
                    </div>
                  </button>
                );
              })}
              {staff.length === 0 && (
                <div className="text-xs text-[#57534E] p-3">No staff members found.</div>
              )}
            </div>
          </div>

          {/* Right Panel: Visible Modules Checkboxes */}
          <div className="lg:col-span-8 bg-white border border-[#E6E0D4] rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(24,21,18,0.03)] space-y-5">
            {selectedMember ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E0D4] pb-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-serif text-xl font-medium text-[#1C1917]">
                        {selectedMember.name}
                      </h2>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FAF8F4] border border-[#E6E0D4] text-[#542B32] font-medium">
                        {selectedMember.role}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      {isSelectedOwner
                        ? 'Hotel Owner automatically has full visibility across all modules.'
                        : `${selectedModules.length} of ${ADMIN_MODULE_CATALOG.length} modules selected for this member.`}
                    </p>
                  </div>

                  {!isSelectedOwner && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedModules(ADMIN_MODULE_CATALOG.map((m) => m.key))}
                        className="px-3 py-1.5 text-xs font-medium border border-[#E6E0D4] rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedModules(['dashboard'])}
                        className="px-3 py-1.5 text-xs font-medium border border-[#E6E0D4] rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
                      >
                        Dashboard Only
                      </button>
                      <button
                        type="button"
                        disabled={savingModules}
                        onClick={handleResetToDefault}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-amber-200 text-amber-800 rounded-lg hover:bg-amber-50 cursor-pointer disabled:opacity-60"
                      >
                        <RotateCcw className="w-3 h-3" /> Role Default
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-5">
                  {MODULE_GROUPS.map((groupName) => {
                    const groupModules = ADMIN_MODULE_CATALOG.filter((m) => m.group === groupName);
                    if (!groupModules.length) return null;
                    return (
                      <div key={groupName} className="space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A6A33]">
                          {groupName}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {groupModules.map((mod) => {
                            const checked = isSelectedOwner || selectedModules.includes(mod.key);
                            return (
                              <button
                                key={mod.key}
                                type="button"
                                disabled={isSelectedOwner}
                                onClick={() => toggleModule(mod.key)}
                                className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-colors ${
                                  isSelectedOwner ? 'opacity-80 cursor-default' : 'cursor-pointer'
                                } ${
                                  checked
                                    ? 'bg-[#FBF9F4] border-[#542B32]'
                                    : 'bg-white border-[#E6E0D4] hover:border-[#C9BEA8]'
                                }`}
                              >
                                <span className="mt-0.5 shrink-0 text-[#542B32]">
                                  {checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-[#A8A29E]" />}
                                </span>
                                <span className="min-w-0">
                                  <span className="block text-sm font-semibold text-[#1C1917]">{mod.label}</span>
                                  <span className="block text-xs text-[#57534E] mt-0.5 leading-snug">{mod.description}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!isSelectedOwner && (
                  <div className="flex items-center justify-between gap-4 border-t border-[#E6E0D4] pt-4">
                    <span className="text-xs text-[#57534E]">
                      Changes sync immediately across Web Admin and Mobile Admin for this member.
                    </span>
                    <button
                      type="button"
                      disabled={savingModules}
                      onClick={handleSaveModules}
                      className="px-5 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {savingModules ? 'Saving...' : `Save Permissions (${selectedModules.length})`}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-sm text-[#57534E] py-8 text-center">
                Add a staff member first to configure visible modules.
              </div>
            )}
          </div>
        </div>
      )}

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
