import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  BedDouble,
  Users,
  ArrowUpRight,
  RefreshCw,
} from 'lucide-react';
import {
  fetchDashboardReport,
  fetchRevenueReport,
  listAuditLogs,
  listPlans,
  listSubscriptions,
  listTenants,
} from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import {
  PageErrorState,
  PageLoadingState,
  computeMonthlyValue,
  formatCurrencyINR,
  formatIsoDate,
  formatIsoDateTime,
} from '../components/SuperAdminComponents';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function SuperAdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({
    tenants: [],
    plans: [],
    subscriptions: [],
    dashboardReport: null,
    revenueReport: null,
    auditLogs: [],
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tenantsRes, plansRes, subsRes, dashRes, revRes, auditRes] = await Promise.all([
        listTenants({ limit: 100 }),
        listPlans({ limit: 100 }),
        listSubscriptions({ limit: 100 }),
        fetchDashboardReport(),
        fetchRevenueReport(),
        listAuditLogs({ limit: 8 }),
      ]);

      setData({
        tenants: tenantsRes?.tenants || [],
        plans: plansRes?.plans || [],
        subscriptions: subsRes?.subscriptions || [],
        dashboardReport: dashRes || null,
        revenueReport: revRes || null,
        auditLogs: auditRes?.logs || [],
      });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load platform dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const metrics = useMemo(() => {
    const totalTenants = data.tenants.length;
    const activeTenants = data.tenants.filter((t) => t.status === 'ACTIVE').length;

    const liveSubscriptions = data.subscriptions.filter(
      (s) => s.status === 'ACTIVE' || s.status === 'TRIAL'
    );
    const mrr = liveSubscriptions
      .filter((s) => s.status === 'ACTIVE')
      .reduce((sum, s) => sum + computeMonthlyValue(s.amount, s.billingCycle), 0);

    const totalRooms = (data.dashboardReport?.roomsByStatus || []).reduce(
      (sum, row) => sum + Number(row.count || 0),
      0
    );
    const totalBookings = (data.dashboardReport?.bookingsByStatus || []).reduce(
      (sum, row) => sum + Number(row.count || 0),
      0
    );
    const netRevenue = data.dashboardReport?.revenue?.netRevenue || 0;
    const totalGuests = data.dashboardReport?.totalGuests || 0;

    return {
      totalTenants,
      activeTenants,
      activeSubs: liveSubscriptions.length,
      mrr,
      totalRooms,
      totalBookings,
      netRevenue,
      totalGuests,
    };
  }, [data]);

  const revenueSeries = useMemo(() => {
    const rows = data.revenueReport?.byMonth || [];
    if (rows.length === 0) {
      return [];
    }
    return rows.map((row) => ({
      label: `${MONTH_NAMES[(row._id?.month || 1) - 1] || row._id?.month} ${row._id?.year || ''}`.trim(),
      netRevenue: Number(row.netRevenue || 0),
      grossAmount: Number(row.grossAmount || 0),
    }));
  }, [data.revenueReport]);

  const planDistribution = useMemo(() => {
    const activeSubsByPlan = new Map();
    for (const sub of data.subscriptions) {
      if (sub.status === 'ACTIVE' || sub.status === 'TRIAL') {
        const planId = sub.planId?._id || sub.planId;
        if (planId) {
          activeSubsByPlan.set(planId, (activeSubsByPlan.get(planId) || 0) + 1);
        }
      }
    }
    return data.plans.map((p) => ({
      plan: p.planName,
      subscribers: activeSubsByPlan.get(p._id) || 0,
    }));
  }, [data.plans, data.subscriptions]);

  const latestSubByTenant = useMemo(() => {
    const map = new Map();
    for (const sub of data.subscriptions) {
      const tId = sub.tenantId?._id || sub.tenantId;
      if (tId && !map.has(tId)) {
        map.set(tId, sub);
      }
    }
    return map;
  }, [data.subscriptions]);

  if (loading) {
    return <PageLoadingState label="Loading Super Admin Dashboard..." />;
  }

  if (error) {
    return <PageErrorState message={error} onRetry={loadDashboard} />;
  }

  const cards = [
    { label: 'Total Tenants', value: metrics.totalTenants, sub: `${metrics.activeTenants} active`, icon: Building2 },
    { label: 'Active & Trial Subscriptions', value: metrics.activeSubs, sub: `${data.plans.length} configured plans`, icon: CreditCard },
    { label: 'Estimated Subscription MRR', value: formatCurrencyINR(metrics.mrr), sub: 'Active billing cycles', icon: CheckCircle2 },
    { label: 'Platform Net Hospitality Revenue', value: formatCurrencyINR(metrics.netRevenue), sub: `${metrics.totalBookings} total bookings`, icon: IndianRupee },
    { label: 'Platform Room Inventory', value: metrics.totalRooms, sub: 'Across all properties', icon: BedDouble },
    { label: 'Registered Hotel Guests', value: metrics.totalGuests, sub: 'Across all tenants', icon: Users },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Platform Governance
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Platform Control Overview
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Live multi-tenant telemetry across {metrics.totalTenants} hotel groups and {metrics.totalRooms} rooms.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-[#E6E0D4] hover:bg-[#FAF8F4] text-[#44403C] text-xs font-semibold rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <Link
            to="/sd/tenants"
            className="px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg shadow-sm"
          >
            Manage Tenants
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
                <span>{c.label}</span>
                <Icon className="w-4 h-4 text-[#B6914F]" />
              </div>
              <div className="font-serif text-3xl font-medium text-[#1C1917] mt-2 tabular-nums">
                {c.value}
              </div>
              <div className="text-[11px] text-[#78716C] mt-1">{c.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-medium text-[#1C1917]">
                Monthly Hospitality Revenue
              </h2>
              <p className="text-xs text-[#78716C]">Aggregated net payment collections across tenants</p>
            </div>
            <Link
              to="/sd/reports"
              className="text-xs font-semibold text-[#542B32] hover:underline inline-flex items-center gap-1"
            >
              Full Reports <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64">
            {revenueSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#78716C] bg-[#FAF8F4] rounded-lg border border-dashed border-[#E6E0D4]">
                No recorded monthly payment collections yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueSeries}>
                  <defs>
                    <linearGradient id="sdRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B6914F" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#B6914F" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#78716C' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#78716C' }} />
                  <Tooltip formatter={(val) => formatCurrencyINR(val)} />
                  <Area
                    type="monotone"
                    dataKey="netRevenue"
                    name="Net Revenue"
                    stroke="#8A6A33"
                    strokeWidth={2}
                    fill="url(#sdRevGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-medium text-[#1C1917]">
                Subscribers by Plan
              </h2>
              <p className="text-xs text-[#78716C]">Active &amp; trial tenant distribution</p>
            </div>
            <Link
              to="/sd/plans"
              className="text-xs font-semibold text-[#542B32] hover:underline inline-flex items-center gap-1"
            >
              Plans <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64">
            {planDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#78716C] bg-[#FAF8F4] rounded-lg border border-dashed border-[#E6E0D4]">
                No subscription plans configured.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={planDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
                  <XAxis dataKey="plan" tick={{ fontSize: 12, fill: '#78716C' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#78716C' }} />
                  <Tooltip />
                  <Bar dataKey="subscribers" name="Tenants" fill="#542B32" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Tenants */}
        <div className="lg:col-span-7 bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EFECE4] flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Registered Tenants</h2>
            <Link to="/sd/tenants" className="text-xs font-semibold text-[#542B32] hover:underline">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Tenant</th>
                  <th className="text-left px-5 py-3 font-medium">Plan</th>
                  <th className="text-left px-5 py-3 font-medium">Status</th>
                  <th className="text-left px-5 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {data.tenants.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-xs text-[#78716C]">
                      No hotel tenants registered yet.
                    </td>
                  </tr>
                ) : (
                  data.tenants.slice(0, 6).map((tenant) => {
                    const sub = latestSubByTenant.get(tenant._id);
                    return (
                      <tr key={tenant._id} className="hover:bg-[#FAF8F4]/70">
                        <td className="px-5 py-3">
                          <Link
                            to={`/sd/tenants/${tenant._id}`}
                            className="font-semibold text-[#1C1917] hover:text-[#542B32] hover:underline"
                          >
                            {tenant.name}
                          </Link>
                          <div className="text-xs font-mono text-[#78716C]">{tenant.code}</div>
                        </td>
                        <td className="px-5 py-3 text-xs text-[#44403C]">
                          {sub?.planId?.planName || 'Unassigned'}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${
                              tenant.status === 'ACTIVE'
                                ? 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]'
                                : 'bg-[#F3F1EC] text-[#57534E] border-[#DED8CE]'
                            }`}
                          >
                            {tenant.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-[#6B655C]">
                          {formatIsoDate(tenant.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Audit Trail */}
        <div className="lg:col-span-5 bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EFECE4] flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Recent Audit Events</h2>
            <Link to="/sd/settings" className="text-xs font-semibold text-[#542B32] hover:underline">
              Inspect All
            </Link>
          </div>
          <div className="divide-y divide-[#EFECE4]">
            {data.auditLogs.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-[#78716C]">
                No audit events recorded yet.
              </div>
            ) : (
              data.auditLogs.map((log) => (
                <div key={log._id} className="px-6 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-[#542B32]">
                      {log.action}
                    </span>
                    <span className="text-[11px] text-[#78716C]">
                      {formatIsoDateTime(log.createdAt)}
                    </span>
                  </div>
                  <div className="text-xs text-[#57534E]">
                    {log.entityType}
                    {log.userId?.email ? ` · by ${log.userId.email}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
