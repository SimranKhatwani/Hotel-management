import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CreditCard,
  IndianRupee,
  BedDouble,
  Users,
  CalendarCheck2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  createSubscription,
  fetchDashboardReport,
  fetchTenantById,
  listAuditLogs,
  listPlans,
  listSubscriptions,
  listTenantBranches,
  updateTenant,
} from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import { Modal } from '../../../components/common/Modal';
import {
  PageErrorState,
  PageLoadingState,
  formatCurrencyINR,
  formatIsoDate,
  formatIsoDateTime,
} from '../components/SuperAdminComponents';

export default function TenantDetailsPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [tenant, setTenant] = useState(null);
  const [branches, setBranches] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [report, setReport] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);

  const [statusUpdating, setStatusUpdating] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subForm, setSubForm] = useState({ planId: '', billingCycle: 'MONTHLY', notes: '' });
  const [subSaving, setSubSaving] = useState(false);
  const [subError, setSubError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tenantRes, branchesRes, subsRes, plansRes, dashRes, auditRes] = await Promise.all([
        fetchTenantById(id),
        listTenantBranches(id, { limit: 50 }).catch(() => ({ branches: [] })),
        listSubscriptions({ tenantId: id, limit: 25 }),
        listPlans({ limit: 100 }),
        fetchDashboardReport({ tenantId: id }),
        listAuditLogs({ tenantId: id, limit: 12 }),
      ]);

      setTenant(tenantRes?.tenant || null);
      setBranches(branchesRes?.branches || []);
      setSubscriptions(subsRes?.subscriptions || []);
      const fetchedPlans = plansRes?.plans || [];
      setPlans(fetchedPlans);
      setReport(dashRes || null);
      setAuditLogs(auditRes?.logs || []);

      if (fetchedPlans.length > 0) {
        const firstActive = fetchedPlans.find((p) => p.status === 'ACTIVE') || fetchedPlans[0];
        setSubForm((prev) => ({
          ...prev,
          planId: prev.planId || firstActive._id,
          billingCycle: prev.billingCycle || firstActive.billingCycle,
        }));
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch tenant details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleToggleStatus = async () => {
    if (!tenant) return;
    setStatusUpdating(true);
    setFeedback('');
    try {
      const nextStatus = tenant.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const res = await updateTenant(tenant._id, { status: nextStatus });
      setTenant(res?.tenant || { ...tenant, status: nextStatus });
      setFeedback(`Tenant status updated to ${nextStatus}.`);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update tenant status.'));
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleAssignPlan = async (e) => {
    e.preventDefault();
    setSubError('');
    setSubSaving(true);
    try {
      await createSubscription({
        tenantId: id,
        planId: subForm.planId,
        billingCycle: subForm.billingCycle,
        status: 'ACTIVE',
        notes: subForm.notes || 'Assigned via Super Admin Tenant Details',
      });
      setSubModalOpen(false);
      setFeedback('Subscription updated successfully.');
      await loadDetails();
    } catch (err) {
      setSubError(extractApiErrorMessage(err, 'Failed to assign subscription plan.'));
    } finally {
      setSubSaving(false);
    }
  };

  if (loading) {
    return <PageLoadingState label="Loading Tenant Details..." />;
  }

  if (error && !tenant) {
    return <PageErrorState message={error} onRetry={loadDetails} />;
  }

  if (!tenant) {
    return <PageErrorState message="Tenant record not found." />;
  }

  const totalRooms = (report?.roomsByStatus || []).reduce((s, r) => s + Number(r.count || 0), 0);
  const totalBookings = (report?.bookingsByStatus || []).reduce((s, b) => s + Number(b.count || 0), 0);
  const activeSub = subscriptions.find((s) => s.status === 'ACTIVE' || s.status === 'TRIAL');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/sd/tenants"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#542B32] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Tenants
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917]">
              {tenant.name}
            </h1>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded bg-[#FAF8F4] border border-[#E6E0D4] text-[#57534E]">
              {tenant.code}
            </span>
            <span
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded border ${
                tenant.status === 'ACTIVE'
                  ? 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]'
                  : 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]'
              }`}
            >
              {tenant.status}
            </span>
          </div>
          <p className="text-xs text-[#78716C]">
            Tenant ID: <span className="font-mono">{tenant._id}</span> · Created {formatIsoDate(tenant.createdAt)}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={loadDetails}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E6E0D4] hover:bg-[#FAF8F4] text-xs font-semibold rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setSubError('');
              setSubModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5" />
            Switch Plan
          </button>
          <button
            type="button"
            disabled={statusUpdating}
            onClick={handleToggleStatus}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#D9CBB6] hover:bg-[#FAF3E8] text-[#1C1917] text-xs font-semibold rounded-lg disabled:opacity-60 cursor-pointer"
          >
            {statusUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {tenant.status === 'ACTIVE' ? 'Deactivate Tenant' : 'Activate Tenant'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-[#EEF6F2] border border-[#C5DED2] text-xs font-medium text-[#173F35]">
          {feedback}
        </div>
      )}

      {error && <PageErrorState message={error} onRetry={loadDetails} />}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Branches / Properties</span>
            <Building2 className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium mt-2 tabular-nums">{branches.length}</div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Total Rooms</span>
            <BedDouble className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium mt-2 tabular-nums">{totalRooms}</div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Bookings / Guests</span>
            <CalendarCheck2 className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium mt-2 tabular-nums">
            {totalBookings} / {report?.totalGuests || 0}
          </div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Net Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="font-serif text-2xl font-medium mt-2 tabular-nums">
            {formatCurrencyINR(report?.revenue?.netRevenue || 0)}
          </div>
        </div>
      </div>

      {/* Active Subscription Banner */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] uppercase tracking-wider text-[#8A6A33] font-semibold">
            Current Subscription
          </div>
          {activeSub ? (
            <>
              <div className="text-lg font-serif font-medium text-[#1C1917]">
                {activeSub.planId?.planName || 'Plan'} · {activeSub.billingCycle}
              </div>
              <p className="text-xs text-[#57534E]">
                Status: <strong>{activeSub.status}</strong> · Amount: {formatCurrencyINR(activeSub.amount)} ·
                Renews {formatIsoDate(activeSub.nextBillingDate || activeSub.endDate)}
              </p>
            </>
          ) : (
            <p className="text-sm text-[#78716C]">No active or trial subscription found for this tenant.</p>
          )}
        </div>
        {activeSub?.planId && (
          <div className="flex flex-wrap gap-2 text-xs font-mono text-[#44403C]">
            <span className="px-2.5 py-1 bg-[#FAF8F4] border border-[#E6E0D4] rounded">
              Branches ≤ {activeSub.planId.branchLimit}
            </span>
            <span className="px-2.5 py-1 bg-[#FAF8F4] border border-[#E6E0D4] rounded">
              Rooms ≤ {activeSub.planId.roomLimit}
            </span>
            <span className="px-2.5 py-1 bg-[#FAF8F4] border border-[#E6E0D4] rounded">
              Staff ≤ {activeSub.planId.staffLimit}
            </span>
          </div>
        )}
      </div>

      {/* Branches + Subscriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium">Hotel Branches</h2>
            <span className="text-xs text-[#78716C]">{branches.length} total</span>
          </div>
          <div className="divide-y divide-[#EFECE4]">
            {branches.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-[#78716C]">
                No branches created for this tenant yet.
              </div>
            ) : (
              branches.map((branch) => (
                <div key={branch._id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#1C1917]">{branch.name}</div>
                    <div className="text-xs text-[#78716C]">
                      <span className="font-mono">{branch.code}</span>
                      {branch.city ? ` · ${branch.city}` : ''}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded border bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]">
                    {branch.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium">Subscription History</h2>
            <Users className="w-4 h-4 text-[#B6914F]" />
          </div>
          <div className="divide-y divide-[#EFECE4]">
            {subscriptions.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-[#78716C]">
                No subscription history records found.
              </div>
            ) : (
              subscriptions.map((sub) => (
                <div key={sub._id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#1C1917]">
                      {sub.planId?.planName || 'Plan'} ({sub.billingCycle})
                    </div>
                    <div className="text-xs text-[#78716C]">
                      {formatIsoDate(sub.startDate)} → {formatIsoDate(sub.endDate)} ·{' '}
                      {formatCurrencyINR(sub.amount)}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded border bg-[#FAF8F4] text-[#44403C] border-[#DED8CE]">
                    {sub.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFECE4]">
          <h2 className="font-serif text-lg font-medium">Tenant Audit Trail</h2>
        </div>
        <div className="divide-y divide-[#EFECE4]">
          {auditLogs.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#78716C]">
              No audit logs recorded for this tenant.
            </div>
          ) : (
            auditLogs.map((log) => (
              <div key={log._id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div>
                  <span className="font-mono font-semibold text-[#542B32] mr-2">{log.action}</span>
                  <span className="text-[#44403C]">{log.entityType}</span>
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

      {/* Switch Subscription Plan Modal */}
      <Modal
        open={subModalOpen}
        onClose={() => !subSaving && setSubModalOpen(false)}
        title="Assign / Switch Subscription Plan"
        subtitle={`Updates subscription plan for ${tenant.name}`}
        size="sm"
      >
        <form onSubmit={handleAssignPlan} className="space-y-4">
          {subError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {subError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Select Plan</label>
            <select
              required
              value={subForm.planId}
              onChange={(e) => setSubForm({ ...subForm, planId: e.target.value })}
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

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Billing Cycle</label>
            <select
              value={subForm.billingCycle}
              onChange={(e) => setSubForm({ ...subForm, billingCycle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
            >
              <option value="MONTHLY">MONTHLY</option>
              <option value="QUARTERLY">QUARTERLY</option>
              <option value="YEARLY">YEARLY</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Notes</label>
            <input
              type="text"
              placeholder="Optional change reason"
              value={subForm.notes}
              onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFECE4]">
            <button
              type="button"
              disabled={subSaving}
              onClick={() => setSubModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CFC2] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={subSaving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer"
            >
              {subSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Apply Plan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
