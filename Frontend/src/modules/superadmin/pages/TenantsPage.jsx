import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Building2, Loader2, AlertCircle } from 'lucide-react';
import {
  listPlans,
  listSubscriptions,
  listTenants,
  onboardTenant,
  updateTenant,
} from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import { Modal } from '../../../components/common/Modal';
import PasswordInput from '../../../components/common/PasswordInput';
import { sanitizeMobileNumber } from '../../../utils/mobileNumber';
import {
  PageErrorState,
  PageLoadingState,
  formatIsoDate,
} from '../components/SuperAdminComponents';

const INITIAL_ONBOARD_FORM = {
  name: '',
  code: '',
  ownerName: '',
  ownerEmail: '',
  ownerPassword: '',
  ownerPhone: '',
  planId: '',
};

export default function TenantsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tenants, setTenants] = useState([]);
  const [plans, setPlans] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [feedback, setFeedback] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_ONBOARD_FORM);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editTarget, setEditTarget] = useState(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tenantsRes, plansRes, subsRes] = await Promise.all([
        listTenants({ limit: 100 }),
        listPlans({ limit: 100 }),
        listSubscriptions({ limit: 100 }),
      ]);
      setTenants(tenantsRes?.tenants || []);
      setPlans(plansRes?.plans || []);
      setSubscriptions(subsRes?.subscriptions || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load tenants.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSubByTenant = useMemo(() => {
    const map = new Map();
    for (const sub of subscriptions) {
      const tId = sub.tenantId?._id || sub.tenantId;
      if (!tId) continue;
      const existing = map.get(tId);
      if (!existing || (sub.status === 'ACTIVE' && existing.status !== 'ACTIVE')) {
        map.set(tId, sub);
      }
    }
    return map;
  }, [subscriptions]);

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(t.name || '').toLowerCase().includes(q) ||
        String(t.code || '').toLowerCase().includes(q)
      );
    });
  }, [tenants, search, statusFilter]);

  const handleOnboardSubmit = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreateSubmitting(true);
    try {
      const payload = {
        name: createForm.name.trim(),
        code: createForm.code.trim().toUpperCase(),
        owner: {
          name: createForm.ownerName.trim(),
          email: createForm.ownerEmail.trim(),
          password: createForm.ownerPassword,
          ...(createForm.ownerPhone.trim() ? { phone: createForm.ownerPhone.trim() } : {}),
        },
        ...(createForm.planId ? { planId: createForm.planId } : {}),
      };
      await onboardTenant(payload);
      setCreateOpen(false);
      setCreateForm(INITIAL_ONBOARD_FORM);
      setFeedback(`Tenant '${payload.name}' onboarded successfully.`);
      await loadData();
    } catch (err) {
      setCreateError(extractApiErrorMessage(err, 'Failed to onboard tenant.'));
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditError('');
    setEditSubmitting(true);
    try {
      await updateTenant(editTarget._id, {
        name: editTarget.name.trim(),
        status: editTarget.status,
      });
      setFeedback(`Updated tenant '${editTarget.name.trim()}'.`);
      setEditTarget(null);
      await loadData();
    } catch (err) {
      setEditError(extractApiErrorMessage(err, 'Failed to update tenant.'));
    } finally {
      setEditSubmitting(false);
    }
  };

  if (loading) {
    return <PageLoadingState label="Loading Tenants..." />;
  }

  if (error) {
    return <PageErrorState message={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-medium text-[#1C1917]">Tenant Management</h1>
          <p className="text-sm text-[#57534E]">
            Onboard hotel groups, monitor status, and inspect tenant configurations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError('');
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Onboard Tenant
        </button>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-[#EEF6F2] border border-[#C5DED2] text-xs font-medium text-[#173F35] flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="text-[#173F35] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white border border-[#E6E0D4] rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by tenant name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#DED8CE] rounded-lg focus:border-[#542B32] focus:outline-none"
          />
        </div>

        <div className="flex gap-1.5">
          {['ALL', 'ACTIVE', 'INACTIVE'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                statusFilter === status
                  ? 'bg-[#181512] text-white border-[#181512]'
                  : 'bg-white text-[#57534E] border-[#DED8CE] hover:bg-[#FAF8F4]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Tenant</th>
                <th className="text-left px-5 py-3 font-medium">Code</th>
                <th className="text-left px-5 py-3 font-medium">Current Plan</th>
                <th className="text-left px-5 py-3 font-medium">Subscription</th>
                <th className="text-left px-5 py-3 font-medium">Status</th>
                <th className="text-left px-5 py-3 font-medium">Onboarded</th>
                <th className="text-right px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#78716C]">
                    <Building2 className="w-6 h-6 mx-auto mb-2 text-[#B8B0A4]" />
                    No tenants match your current filters.
                  </td>
                </tr>
              ) : (
                filteredTenants.map((tenant) => {
                  const sub = activeSubByTenant.get(tenant._id);
                  return (
                    <tr key={tenant._id} className="hover:bg-[#FAF8F4]/70">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/sd/tenants/${tenant._id}`}
                          className="font-semibold text-[#1C1917] hover:text-[#542B32] hover:underline"
                        >
                          {tenant.name}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#57534E]">
                        {tenant.code}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#44403C]">
                        {sub?.planId?.planName || 'None'}
                      </td>
                      <td className="px-5 py-3.5">
                        {sub ? (
                          <span className="inline-flex px-2 py-0.5 text-[11px] font-semibold rounded border bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]">
                            {sub.status}
                          </span>
                        ) : (
                          <span className="text-xs text-[#78716C]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 text-[11px] font-semibold rounded border ${
                            tenant.status === 'ACTIVE'
                              ? 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]'
                              : 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]'
                          }`}
                        >
                          {tenant.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#6B655C]">
                        {formatIsoDate(tenant.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/sd/tenants/${tenant._id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-[#FAF8F4] border border-[#E6E0D4] hover:bg-[#EFECE4] rounded-lg"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Details
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setEditError('');
                              setEditTarget({ ...tenant });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#542B32] bg-white border border-[#D9CBB6] hover:bg-[#FAF3E8] rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboard Tenant Modal */}
      <Modal
        open={createOpen}
        onClose={() => !createSubmitting && setCreateOpen(false)}
        title="Onboard New Hotel Tenant"
        subtitle="Creates the tenant organization, Tenant Owner user account, and initial subscription."
        size="lg"
      >
        <form onSubmit={handleOnboardSubmit} className="space-y-4">
          {createError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{createError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Tenant / Hotel Group Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Royal Heritage Hotels"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Tenant Code * (letters, numbers, _, -)
              </label>
              <input
                type="text"
                required
                pattern="^[A-Za-z0-9_-]+$"
                placeholder="e.g. ROYAL_HERITAGE"
                value={createForm.code}
                onChange={(e) =>
                  setCreateForm({ ...createForm, code: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Owner Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rajesh Rathore"
                value={createForm.ownerName}
                onChange={(e) => setCreateForm({ ...createForm, ownerName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Owner Email *
              </label>
              <input
                type="email"
                required
                placeholder="owner@hotelgroup.com"
                value={createForm.ownerEmail}
                onChange={(e) => setCreateForm({ ...createForm, ownerEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Owner Initial Password * (min 8 chars)
              </label>
              <PasswordInput
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={createForm.ownerPassword}
                onChange={(e) =>
                  setCreateForm({ ...createForm, ownerPassword: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Owner Phone
              </label>
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                title="Enter exactly 10 digits"
                placeholder="10-digit mobile number"
                value={createForm.ownerPhone}
                onChange={(e) => setCreateForm({ ...createForm, ownerPhone: sanitizeMobileNumber(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Subscription Plan (optional — defaults to Trial on lowest active plan)
              </label>
              <select
                value={createForm.planId}
                onChange={(e) => setCreateForm({ ...createForm, planId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                <option value="">Default Trial Plan</option>
                {plans
                  .filter((p) => p.status === 'ACTIVE')
                  .map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.planName} ({p.billingCycle} · ₹{p.price})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFECE4]">
            <button
              type="button"
              disabled={createSubmitting}
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CFC2] rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {createSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Onboard Tenant
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Tenant Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => !editSubmitting && setEditTarget(null)}
        title="Edit Tenant"
        subtitle={editTarget?.code ? `Tenant Code: ${editTarget.code}` : ''}
        size="sm"
      >
        {editTarget && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            {editError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {editError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Tenant Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={editTarget.name}
                onChange={(e) => setEditTarget({ ...editTarget, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Status</label>
              <select
                value={editTarget.status}
                onChange={(e) => setEditTarget({ ...editTarget, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFECE4]">
              <button
                type="button"
                disabled={editSubmitting}
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CFC2] rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {editSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
