import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Check, Ban, Loader2, AlertCircle } from 'lucide-react';
import {
  createPlan,
  deactivatePlan,
  listPlans,
  updatePlan,
} from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import { ConfirmDialog, Modal } from '../../../components/common/Modal';
import {
  PageErrorState,
  PageLoadingState,
  formatCurrencyINR,
} from '../components/SuperAdminComponents';

const FEATURE_KEYS = [
  { key: 'websiteCms', label: 'Website CMS' },
  { key: 'restaurantPos', label: 'Restaurant POS' },
  { key: 'advancedReports', label: 'Advanced Reports' },
  { key: 'coupons', label: 'Promotional Coupons' },
  { key: 'housekeeping', label: 'Housekeeping Ops' },
  { key: 'multiRoleStaff', label: 'Multi-Role Staff' },
  { key: 'apiAccess', label: 'API Access' },
];

function createEmptyPlanForm() {
  return {
    _id: null,
    planName: '',
    description: '',
    price: 9999,
    billingCycle: 'MONTHLY',
    branchLimit: 3,
    roomLimit: 50,
    staffLimit: 25,
    status: 'ACTIVE',
    features: {
      websiteCms: true,
      restaurantPos: false,
      advancedReports: true,
      coupons: true,
      housekeeping: true,
      multiRoleStaff: true,
      apiAccess: false,
    },
  };
}

export default function PlansPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [plans, setPlans] = useState([]);
  const [feedback, setFeedback] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(createEmptyPlanForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listPlans({ limit: 100 });
      setPlans(res?.plans || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch subscription plans.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const openCreateModal = () => {
    setFormError('');
    setForm(createEmptyPlanForm());
    setModalOpen(true);
  };

  const openEditModal = (plan) => {
    setFormError('');
    setForm({
      _id: plan._id,
      planName: plan.planName || '',
      description: plan.description || '',
      price: plan.price ?? 0,
      billingCycle: plan.billingCycle || 'MONTHLY',
      branchLimit: plan.branchLimit ?? 1,
      roomLimit: plan.roomLimit ?? 10,
      staffLimit: plan.staffLimit ?? 5,
      status: plan.status || 'ACTIVE',
      features: {
        websiteCms: Boolean(plan.features?.websiteCms),
        restaurantPos: Boolean(plan.features?.restaurantPos),
        advancedReports: Boolean(plan.features?.advancedReports),
        coupons: Boolean(plan.features?.coupons),
        housekeeping: Boolean(plan.features?.housekeeping),
        multiRoleStaff: Boolean(plan.features?.multiRoleStaff),
        apiAccess: Boolean(plan.features?.apiAccess),
      },
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        planName: form.planName.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        billingCycle: form.billingCycle,
        branchLimit: Number(form.branchLimit),
        roomLimit: Number(form.roomLimit),
        staffLimit: Number(form.staffLimit),
        features: form.features,
      };

      if (form._id) {
        await updatePlan(form._id, { ...payload, status: form.status });
        setFeedback(`Updated subscription plan '${payload.planName}'.`);
      } else {
        await createPlan(payload);
        setFeedback(`Created subscription plan '${payload.planName}'.`);
      }

      setModalOpen(false);
      await loadPlans();
    } catch (err) {
      setFormError(extractApiErrorMessage(err, 'Failed to save subscription plan.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await deactivatePlan(deactivateTarget._id);
      setFeedback(`Plan '${deactivateTarget.planName}' deactivated.`);
      await loadPlans();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to deactivate plan.'));
    }
  };

  if (loading) {
    return <PageLoadingState label="Loading Subscription Plans..." />;
  }

  if (error) {
    return <PageErrorState message={error} onRetry={loadPlans} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-medium text-[#1C1917]">Subscription Plans</h1>
          <p className="text-sm text-[#57534E]">
            Configure tier pricing, quota ceilings, and SaaS module entitlements.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Plan
        </button>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-[#EEF6F2] border border-[#C5DED2] text-xs font-medium text-[#173F35] flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {plans.length === 0 ? (
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-10 text-center text-sm text-[#78716C]">
          No subscription plans found. Create your first SaaS tier above.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan._id}
              className="bg-white border border-[#E6E0D4] rounded-xl p-6 flex flex-col justify-between space-y-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-[#1C1917]">{plan.planName}</h2>
                    {plan.description && (
                      <p className="text-xs text-[#6B655C] mt-1">{plan.description}</p>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded border shrink-0 ${
                      plan.status === 'ACTIVE'
                        ? 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]'
                        : 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]'
                    }`}
                  >
                    {plan.status}
                  </span>
                </div>

                <div>
                  <div className="font-serif text-3xl font-medium text-[#1C1917] tabular-nums">
                    {formatCurrencyINR(plan.price)}
                    <span className="text-xs font-sans font-normal text-[#78716C]">
                      {' '}
                      / {plan.billingCycle}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#EFECE4] text-center">
                  <div>
                    <div className="text-[11px] text-[#78716C]">Branches</div>
                    <div className="font-mono text-sm font-semibold text-[#1C1917]">
                      {plan.branchLimit}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#78716C]">Rooms</div>
                    <div className="font-mono text-sm font-semibold text-[#1C1917]">
                      {plan.roomLimit}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#78716C]">Staff</div>
                    <div className="font-mono text-sm font-semibold text-[#1C1917]">
                      {plan.staffLimit}
                    </div>
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs">
                  {FEATURE_KEYS.map((feat) => {
                    const enabled = Boolean(plan.features?.[feat.key]);
                    return (
                      <li
                        key={feat.key}
                        className={`flex items-center gap-2 ${
                          enabled ? 'text-[#1C1917]' : 'text-[#A8A29E] line-through'
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 ${
                            enabled ? 'text-[#173F35]' : 'text-[#D6CFC2]'
                          }`}
                        />
                        <span>{feat.label}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[#EFECE4]">
                <button
                  type="button"
                  onClick={() => openEditModal(plan)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFECE4] border border-[#E6E0D4] rounded-lg cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Plan
                </button>
                {plan.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => setDeactivateTarget(plan)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-[#991B1B] bg-[#FBF0F0] hover:bg-red-100 border border-[#ECC8CE] rounded-lg cursor-pointer"
                    title="Deactivate Plan"
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={form._id ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
        subtitle="Changes sync directly with backend subscription quota & feature checks."
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Plan Name *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={form.planName}
                onChange={(e) => setForm({ ...form, planName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Billing Cycle *</label>
              <select
                value={form.billingCycle}
                onChange={(e) => setForm({ ...form, billingCycle: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                <option value="MONTHLY">MONTHLY</option>
                <option value="QUARTERLY">QUARTERLY</option>
                <option value="YEARLY">YEARLY</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Price (INR) *</label>
              <input
                type="number"
                required
                min={0}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            {form._id && (
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Branch Limit *</label>
              <input
                type="number"
                required
                min={1}
                value={form.branchLimit}
                onChange={(e) => setForm({ ...form, branchLimit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Room Limit *</label>
              <input
                type="number"
                required
                min={1}
                value={form.roomLimit}
                onChange={(e) => setForm({ ...form, roomLimit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Staff Limit *</label>
              <input
                type="number"
                required
                min={1}
                value={form.staffLimit}
                onChange={(e) => setForm({ ...form, staffLimit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#EFECE4]">
            <div className="text-xs font-semibold text-[#44403C] mb-2.5">Enabled Features</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FEATURE_KEYS.map((feat) => (
                <label
                  key={feat.key}
                  className="flex items-center gap-2.5 text-xs text-[#1C1917] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.features[feat.key])}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        features: { ...form.features, [feat.key]: e.target.checked },
                      })
                    }
                    className="w-4 h-4 rounded accent-[#542B32]"
                  />
                  <span>{feat.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFECE4]">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CFC2] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {form._id ? 'Update Plan' : 'Create Plan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
        title="Deactivate Subscription Plan"
        message={`Deactivate '${deactivateTarget?.planName}'? Active subscribers remain valid until updated, and new assignments will be prevented.`}
        confirmLabel="Deactivate"
        danger
      />
    </div>
  );
}
