import React, { useState } from 'react';
import { Plus, Pencil, Check } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatINR } from '../../utils/hotelLogic';

export default function PlansPage() {
  const { state, savePlan } = useHotelSaaS();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    id: null,
    name: '',
    tagline: '',
    monthlyPrice: 9999,
    yearlyPrice: 99990,
    roomLimit: 30,
    staffLimit: 15,
    active: true,
    description: '',
    features: {
      websiteCms: true,
      restaurantPos: true,
      advancedReports: true,
      coupons: true,
      housekeeping: true,
      multiRoleStaff: true,
      apiAccess: false,
    },
  });

  const openAdd = () => {
    setForm({
      id: null,
      name: '',
      tagline: 'For growing luxury estates',
      monthlyPrice: 19999,
      yearlyPrice: 199990,
      roomLimit: 60,
      staffLimit: 35,
      active: true,
      description: '',
      features: {
        websiteCms: true,
        restaurantPos: true,
        advancedReports: true,
        coupons: true,
        housekeeping: true,
        multiRoleStaff: true,
        apiAccess: false,
      },
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    savePlan({
      ...form,
      monthlyPrice: Number(form.monthlyPrice),
      yearlyPrice: Number(form.yearlyPrice),
      roomLimit: Number(form.roomLimit),
      staffLimit: Number(form.staffLimit),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Subscription Plans</h1>
          <p className="text-sm text-slate-500">
            Configure tier pricing, room/staff ceilings, and module entitlements.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create Plan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {state.plans.map((plan) => (
          <div key={plan.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{plan.name}</h2>
                  <p className="text-xs text-slate-500">{plan.tagline}</p>
                </div>
                <StatusBadge status={plan.active ? 'Active' : 'Inactive'} />
              </div>

              <div>
                <div className="text-3xl font-bold font-mono text-slate-900 tabular-nums">
                  {formatINR(plan.monthlyPrice)}
                  <span className="text-xs font-sans font-normal text-slate-500"> / month</span>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  or {formatINR(plan.yearlyPrice)} / year
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div>
                  <span className="text-slate-500 block">Room Limit</span>
                  <strong className="font-mono text-slate-900 tabular-nums">{plan.roomLimit} rooms</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Staff Seats</span>
                  <strong className="font-mono text-slate-900 tabular-nums">{plan.staffLimit} seats</strong>
                </div>
              </div>

              <ul className="space-y-1.5 text-xs text-slate-700">
                {Object.entries(plan.features || {}).map(([key, enabled]) => (
                  <li key={key} className={`flex items-center gap-2 ${enabled ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                    <Check className={`w-3.5 h-3.5 ${enabled ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span>{key}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setForm({ ...plan });
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit Plan
              </button>
              <button
                type="button"
                onClick={() => savePlan({ ...plan, active: !plan.active })}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {plan.active ? 'Archive' : 'Restore'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Subscription Plan' : 'New Subscription Plan'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Plan Name *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tagline</label>
              <input type="text" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Monthly Price (INR)</label>
              <input type="number" required value={form.monthlyPrice} onChange={(e) => setForm({ ...form, monthlyPrice: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Yearly Price (INR)</label>
              <input type="number" required value={form.yearlyPrice} onChange={(e) => setForm({ ...form, yearlyPrice: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Max Rooms</label>
              <input type="number" required value={form.roomLimit} onChange={(e) => setForm({ ...form, roomLimit: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Max Staff</label>
              <input type="number" required value={form.staffLimit} onChange={(e) => setForm({ ...form, staffLimit: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save Plan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
