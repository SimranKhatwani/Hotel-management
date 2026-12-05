import React from 'react';
import { RotateCcw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { formatINR } from '../../utils/hotelLogic';

export default function PlatformPaymentsPage() {
  const { state, refundSubscriptionPayment } = useHotelSaaS();

  const totalRev = state.subscriptionPayments
    .filter((p) => p.status === 'Paid')
    .reduce((s, p) => s + Number(p.amount || 0), 0);

  const chartData = state.hotels.map((h) => ({
    hotel: h.name.split(' ').slice(0, 2).join(' '),
    revenue: state.subscriptionPayments
      .filter((p) => p.tenantId === h.id && p.status === 'Paid')
      .reduce((s, p) => s + p.amount, 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Subscription Payments</h1>
        <p className="text-sm text-slate-500">
          SaaS billing ledger across all hotel tenants. Net settled revenue:{' '}
          <strong className="font-mono text-slate-900 tabular-nums">{formatINR(totalRev)}</strong>
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="text-sm font-semibold text-slate-900 mb-3">Revenue by Tenant</div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="hotel" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#d97706" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Transaction</th>
                <th className="text-left px-5 py-3">Hotel</th>
                <th className="text-left px-5 py-3">Plan &amp; Cycle</th>
                <th className="text-left px-5 py-3">Method</th>
                <th className="text-left px-5 py-3">Date</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Amount</th>
                <th className="text-right px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.subscriptionPayments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-mono text-xs font-semibold">{p.id}</td>
                  <td className="px-5 py-3 font-medium">{p.hotelName}</td>
                  <td className="px-5 py-3 text-xs">{p.planName} ({p.billingCycle})</td>
                  <td className="px-5 py-3 text-xs text-slate-600">{p.method}</td>
                  <td className="px-5 py-3 text-xs tabular-nums">{p.date}</td>
                  <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                    {formatINR(p.amount)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {p.status === 'Paid' && (
                      <button
                        type="button"
                        onClick={() => refundSubscriptionPayment(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-purple-200 text-purple-700 rounded hover:bg-purple-50 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
