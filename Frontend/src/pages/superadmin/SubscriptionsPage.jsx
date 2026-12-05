import React, { useState } from 'react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { formatINR } from '../../utils/hotelLogic';

export default function SubscriptionsPage() {
  const { state, updateTenantSubscription } = useHotelSaaS();
  const [filter, setFilter] = useState('ALL');

  const filtered = state.hotels.filter(
    (h) => filter === 'ALL' || h.subscriptionStatus === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tenant Subscriptions</h1>
          <p className="text-sm text-slate-500">
            Changing a tenant’s plan or subscription status immediately updates their Hotel Admin module entitlements.
          </p>
        </div>

        <div className="flex gap-1.5">
          {['ALL', 'Active', 'Pending', 'Expired'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                filter === s ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Hotel Tenant</th>
                <th className="text-left px-5 py-3">Assigned Plan</th>
                <th className="text-left px-5 py-3">Billing Cycle</th>
                <th className="text-left px-5 py-3">Next Renewal</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((h) => {
                const plan = state.plans.find((p) => p.id === h.planId);
                const price = h.billingCycle === 'Yearly' ? plan?.yearlyPrice : plan?.monthlyPrice;
                return (
                  <tr key={h.id}>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900">{h.name}</div>
                      <div className="text-xs text-slate-500">{h.ownerEmail}</div>
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={h.planId}
                        onChange={(e) =>
                          updateTenantSubscription(h.id, { planId: e.target.value })
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-medium"
                      >
                        {state.plans.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={h.billingCycle}
                        onChange={(e) =>
                          updateTenantSubscription(h.id, { billingCycle: e.target.value })
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="Monthly">Monthly</option>
                        <option value="Yearly">Yearly</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-xs tabular-nums text-slate-600">{h.nextBillingDate}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={h.subscriptionStatus} />
                        <select
                          value={h.subscriptionStatus}
                          onChange={(e) =>
                            updateTenantSubscription(h.id, { subscriptionStatus: e.target.value })
                          }
                          className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                        >
                          <option value="Active">Active</option>
                          <option value="Pending">Pending</option>
                          <option value="Expired">Expired</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatINR(price || 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
