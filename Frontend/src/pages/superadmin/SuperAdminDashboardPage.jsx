import React from 'react';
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
import { Building2, CheckCircle2, PauseCircle, IndianRupee, Users, TrendingUp } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { formatINR } from '../../utils/hotelLogic';

export default function SuperAdminDashboardPage() {
  const { state } = useHotelSaaS();

  const totalHotels = state.hotels.length;
  const activeHotels = state.hotels.filter((h) => h.status === 'Active').length;
  const inactiveHotels = totalHotels - activeHotels;
  const activeSubs = state.hotels.filter((h) => h.subscriptionStatus === 'Active').length;

  const mrr = state.hotels
    .filter((h) => h.subscriptionStatus === 'Active')
    .reduce((sum, h) => {
      const plan = state.plans.find((p) => p.id === h.planId);
      if (!plan) return sum;
      return sum + (h.billingCycle === 'Yearly' ? Math.round(plan.yearlyPrice / 12) : plan.monthlyPrice);
    }, 0);

  const subRevenue = state.subscriptionPayments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const growthSeries = [
    { month: 'Jul', mrr: Math.round(mrr * 0.62), tenants: Math.max(1, totalHotels - 2) },
    { month: 'Aug', mrr: Math.round(mrr * 0.72), tenants: Math.max(1, totalHotels - 1) },
    { month: 'Sep', mrr: Math.round(mrr * 0.84), tenants: Math.max(2, totalHotels - 1) },
    { month: 'Oct', mrr: Math.round(mrr * 0.92), tenants: totalHotels },
    { month: 'Nov', mrr: Math.round(mrr * 0.97), tenants: totalHotels },
    { month: 'Dec', mrr, tenants: totalHotels },
  ];

  const planDistribution = state.plans.map((p) => ({
    plan: p.name,
    hotels: state.hotels.filter((h) => h.planId === p.id).length,
  }));

  const cards = [
    { label: 'Total Registered Hotels', value: totalHotels, icon: Building2 },
    { label: 'Active Hotels', value: activeHotels, icon: CheckCircle2 },
    { label: 'Inactive Hotels', value: inactiveHotels, icon: PauseCircle },
    { label: 'Active Subscribers', value: activeSubs, icon: Users },
    { label: 'Monthly Recurring Rev (MRR)', value: formatINR(mrr), icon: TrendingUp },
    { label: 'Total Subscription Revenue', value: formatINR(subRevenue), icon: IndianRupee },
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
            Central oversight for {totalHotels} registered hotel, {state.rooms.length} rooms, and {state.bookings.length} reservations.
          </p>
        </div>
        <Link
          to="/sa/tenants"
          className="px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg shadow-sm"
        >
          Manage Hotel Profile
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="flex items-center justify-between text-xs font-medium text-[#78716C]">
                <span>{c.label}</span>
                <Icon className="w-4 h-4 text-[#B6914F]" />
              </div>
              <div className="font-serif text-3xl font-medium text-[#1C1917] mt-2 tabular-nums">{c.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div>
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Subscription Growth &amp; MRR</h2>
            <p className="text-xs text-[#78716C]">6-month recurring revenue trajectory (INR)</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#78716C' }} />
                <YAxis tick={{ fontSize: 11, fill: '#78716C' }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Area type="monotone" dataKey="mrr" stroke="#B6914F" fill="#FBF5E8" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div>
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Subscription Tiers</h2>
            <p className="text-xs text-[#78716C]">Active license distribution across Starter, Pro, and Enterprise</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
                <XAxis dataKey="plan" tick={{ fontSize: 11, fill: '#78716C' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#78716C' }} />
                <Tooltip />
                <Bar dataKey="hotels" fill="#542B32" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Hotels & Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Registered Hotel Tenants</h2>
            <Link to="/sa/tenants" className="text-xs font-medium text-amber-700 hover:underline">Manage</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {state.hotels.map((h) => {
              const plan = state.plans.find((p) => p.id === h.planId);
              return (
                <div key={h.id} className="px-6 py-3.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-slate-900">{h.name}</div>
                    <div className="text-xs text-slate-500">
                      /{h.slug} · {plan?.name} ({h.billingCycle})
                    </div>
                  </div>
                  <StatusBadge status={h.status} />
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent Platform Activity</h2>
            <Link to="/sa/audit-logs" className="text-xs font-medium text-amber-700 hover:underline">Audit Logs</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {state.auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="px-6 py-3.5 text-sm">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-900">{log.action}</span>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">{log.timestamp}</span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {log.target} · by {log.actor}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
