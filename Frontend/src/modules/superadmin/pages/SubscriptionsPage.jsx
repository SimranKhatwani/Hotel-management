import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Loader2, AlertCircle, CreditCard } from 'lucide-react';
import {
  createSubscription,
  listPlans,
  listSubscriptions,
  listTenants,
  updateSubscription,
} from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import { Modal } from '../../../components/common/Modal';
import {
  PageErrorState,
  PageLoadingState,
  formatCurrencyINR,
  formatIsoDate,
} from '../components/SuperAdminComponents';

const STATUS_FILTERS = ['ALL', 'ACTIVE', 'TRIAL', 'PAST_DUE', 'CANCELLED', 'EXPIRED', 'SUPERSEDED'];

export default function SubscriptionsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subscriptions, setSubscriptions] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [plans, setPlans] = useState([]);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [feedback, setFeedback] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    tenantId: '',
    planId: '',
    billingCycle: 'MONTHLY',
    status: 'ACTIVE',
    notes: '',
  });
  const [createSaving, setCreateSaving] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editTarget, setEditTarget] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [subsRes, tenantsRes, plansRes] = await Promise.all([
        listSubscriptions({ limit: 100 }),
        listTenants({ limit: 100 }),
        listPlans({ limit: 100 }),
      ]);
      const fetchedTenants = tenantsRes?.tenants || [];
      const fetchedPlans = plansRes?.plans || [];
      setSubscriptions(subsRes?.subscriptions || []);
      setTenants(fetchedTenants);
      setPlans(fetchedPlans);

      const activePlan = fetchedPlans.find((p) => p.status === 'ACTIVE') || fetchedPlans[0];
      setCreateForm((prev) => ({
        ...prev,
        tenantId: prev.tenantId || fetchedTenants[0]?._id || '',
        planId: prev.planId || activePlan?._id || '',
        billingCycle: prev.billingCycle || activePlan?.billingCycle || 'MONTHLY',
      }));
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch subscriptions.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredSubs = useMemo(() => {
    if (statusFilter === 'ALL') return subscriptions;
    return subscriptions.filter((s) => s.status === statusFilter);
  }, [subscriptions, statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreateSaving(true);
    try {
      await createSubscription({
        tenantId: createForm.tenantId,
        planId: createForm.planId,
        billingCycle: createForm.billingCycle,
        status: createForm.status,
        notes: createForm.notes.trim(),
      });
      setCreateOpen(false);
      setFeedback('Subscription assigned successfully.');
      await loadData();
    } catch (err) {
      setCreateError(extractApiErrorMessage(err, 'Failed to create subscription.'));
    } finally {
      setCreateSaving(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditError('');
    setEditSaving(true);
    try {
      await updateSubscription(editTarget._id, {
        planId: editTarget.planId,
        billingCycle: editTarget.billingCycle,
        status: editTarget.status,
        notes: editTarget.notes || '',
      });
      setEditTarget(null);
      setFeedback('Subscription updated successfully.');
      await loadData();
    } catch (err) {
      setEditError(extractApiErrorMessage(err, 'Failed to update subscription.'));
    } finally {
      setEditSaving(false);
    }
  };

  if (loading) {
    return <PageLoadingState label="Loading Subscriptions..." />;
  }

  if (error) {
    return <PageErrorState message={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-medium text-[#1C1917]">
            Subscription Management
          </h1>
          <p className="text-sm text-[#57534E]">
            Manage tenant subscription tiers, billing cycles, renewals, and plan switches.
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
          Assign Subscription
        </button>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-[#EEF6F2] border border-[#C5DED2] text-xs font-medium text-[#173F35] flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              statusFilter === s
                ? 'bg-[#181512] text-white border-[#181512]'
                : 'bg-white text-[#57534E] border-[#DED8CE] hover:bg-[#FAF8F4]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Tenant</th>
                <th className="text-left px-5 py-3 font-medium">Plan</th>
                <th className="text-left px-5 py-3 font-medium">Cycle</th>
                <th className="text-left px-5 py-3 font-medium">Amount</th>
                <th className="text-left px-5 py-3 font-medium">Period</th>
                <th className="text-left px-5 py-3 font-medium">Status</th>
                <th className="text-right px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {filteredSubs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#78716C]">
                    <CreditCard className="w-6 h-6 mx-auto mb-2 text-[#B8B0A4]" />
                    No subscriptions match this filter.
                  </td>
                </tr>
              ) : (
                filteredSubs.map((sub) => {
                  const tenantObj = sub.tenantId;
                  const planObj = sub.planId;
                  return (
                    <tr key={sub._id} className="hover:bg-[#FAF8F4]/70">
                      <td className="px-5 py-3.5">
                        {tenantObj?._id ? (
                          <Link
                            to={`/sd/tenants/${tenantObj._id}`}
                            className="font-semibold text-[#1C1917] hover:text-[#542B32] hover:underline"
                          >
                            {tenantObj.name}
                          </Link>
                        ) : (
                          <span className="font-semibold text-[#1C1917]">Unknown Tenant</span>
                        )}
                        {tenantObj?.code && (
                          <div className="text-xs font-mono text-[#78716C]">{tenantObj.code}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-[#1C1917]">
                        {planObj?.planName || 'Plan'}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-mono text-[#57534E]">
                        {sub.billingCycle}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-mono text-[#1C1917] tabular-nums">
                        {formatCurrencyINR(sub.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#6B655C]">
                        {formatIsoDate(sub.startDate)} → {formatIsoDate(sub.endDate)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 text-[11px] font-semibold rounded border ${
                            sub.status === 'ACTIVE'
                              ? 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]'
                              : sub.status === 'TRIAL'
                              ? 'bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]'
                              : 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditError('');
                            setEditTarget({
                              _id: sub._id,
                              tenantName: tenantObj?.name || 'Tenant',
                              planId: planObj?._id || sub.planId,
                              billingCycle: sub.billingCycle || 'MONTHLY',
                              status: sub.status || 'ACTIVE',
                              notes: sub.notes || '',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#542B32] bg-white border border-[#D9CBB6] hover:bg-[#FAF3E8] rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Subscription Modal */}
      <Modal
        open={createOpen}
        onClose={() => !createSaving && setCreateOpen(false)}
        title="Assign Subscription to Tenant"
        subtitle="Previous active/trial subscription for this tenant will be marked SUPERSEDED."
        size="sm"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{createError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Tenant *</label>
            <select
              required
              value={createForm.tenantId}
              onChange={(e) => setCreateForm({ ...createForm, tenantId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
            >
              {tenants.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Plan *</label>
            <select
              required
              value={createForm.planId}
              onChange={(e) => setCreateForm({ ...createForm, planId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
            >
              {plans
                .filter((p) => p.status === 'ACTIVE')
                .map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.planName} (₹{p.price} / {p.billingCycle})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Cycle</label>
              <select
                value={createForm.billingCycle}
                onChange={(e) => setCreateForm({ ...createForm, billingCycle: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                <option value="MONTHLY">MONTHLY</option>
                <option value="QUARTERLY">QUARTERLY</option>
                <option value="YEARLY">YEARLY</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Initial Status</label>
              <select
                value={createForm.status}
                onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="TRIAL">TRIAL</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Notes</label>
            <input
              type="text"
              value={createForm.notes}
              onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
              placeholder="Optional note"
              className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFECE4]">
            <button
              type="button"
              disabled={createSaving}
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CFC2] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createSaving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer"
            >
              {createSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Assign
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Subscription Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => !editSaving && setEditTarget(null)}
        title="Manage Subscription"
        subtitle={editTarget?.tenantName || ''}
        size="sm"
      >
        {editTarget && (
          <form onSubmit={handleUpdate} className="space-y-4">
            {editError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {editError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Plan</label>
              <select
                value={editTarget.planId}
                onChange={(e) => setEditTarget({ ...editTarget, planId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                {plans
                  .filter((p) => p.status === 'ACTIVE')
                  .map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.planName} (₹{p.price})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Cycle</label>
                <select
                  value={editTarget.billingCycle}
                  onChange={(e) => setEditTarget({ ...editTarget, billingCycle: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  <option value="MONTHLY">MONTHLY</option>
                  <option value="QUARTERLY">QUARTERLY</option>
                  <option value="YEARLY">YEARLY</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Status</label>
                <select
                  value={editTarget.status}
                  onChange={(e) => setEditTarget({ ...editTarget, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  {['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Notes</label>
              <input
                type="text"
                value={editTarget.notes}
                onChange={(e) => setEditTarget({ ...editTarget, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFECE4]">
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CFC2] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer"
              >
                {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
