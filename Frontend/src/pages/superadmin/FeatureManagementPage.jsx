import React from 'react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';

const FEATURE_META = [
  { key: 'websiteCms', label: 'Public Website CMS', desc: 'Custom colors, hero photography, SEO, and copy' },
  { key: 'restaurantPos', label: 'Restaurant & Room Service POS', desc: 'In-room dining menu and folio charge posting' },
  { key: 'advancedReports', label: 'Reports & CSV Exports', desc: 'GST tax reports, occupancy analytics, CSV downloads' },
  { key: 'coupons', label: 'Coupons & Offers Engine', desc: 'Percentage/fixed promo codes on checkout' },
  { key: 'housekeeping', label: 'Housekeeping & Maintenance', desc: 'Cleaning checklists, auto-room ready status' },
  { key: 'multiRoleStaff', label: 'Multi-Department Staff RBAC', desc: 'Role permissions across 6 departments' },
  { key: 'apiAccess', label: 'External Channel API Access', desc: 'OTA & third-party integration hooks' },
];

export default function FeatureManagementPage() {
  const { state, savePlan } = useHotelSaaS();

  const toggleFeature = (plan, key) => {
    savePlan({
      ...plan,
      features: {
        ...plan.features,
        [key]: !plan.features?.[key],
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Plan Feature Matrix</h1>
        <p className="text-sm text-slate-500">
          Enable or disable modules per subscription tier. Changes apply instantaneously to all subscribed Hotel Admin dashboards.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="text-left px-6 py-4">SaaS Module</th>
                {state.plans.map((p) => (
                  <th key={p.id} className="text-center px-6 py-4">{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {FEATURE_META.map((feat) => (
                <tr key={feat.key}>
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">{feat.label}</div>
                    <div className="text-xs text-slate-500">{feat.desc}</div>
                  </td>
                  {state.plans.map((plan) => {
                    const enabled = Boolean(plan.features?.[feat.key]);
                    return (
                      <td key={plan.id} className="px-6 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => toggleFeature(plan, feat.key)}
                          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            enabled
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
