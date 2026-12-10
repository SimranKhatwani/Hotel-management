import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { Modal } from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { formatINR } from '../../utils/hotelLogic';

const WEEKDAYS = [
  { day: 0, label: 'Sun' },
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
];

export default function PricingRatesPage() {
  const { tenant } = useOutletContext();
  const { state, saveRateRule, deleteRateRule } = useHotelSaaS();

  const categories = state.roomCategories.filter((c) => c.tenantId === tenant.id);
  const rules = state.rateRules.filter((r) => r.tenantId === tenant.id);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: null,
    name: '',
    type: 'Seasonal',
    categoryId: 'ALL',
    startDate: '',
    endDate: '',
    adjustmentType: 'Percentage',
    adjustmentValue: 10,
    daysOfWeek: [],
    active: true,
  });

  const openAdd = () => {
    setForm({
      id: null,
      name: '',
      type: 'Seasonal',
      categoryId: 'ALL',
      startDate: '2026-12-10',
      endDate: '2027-01-10',
      adjustmentType: 'Percentage',
      adjustmentValue: 15,
      daysOfWeek: [],
      active: true,
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveRateRule(tenant.id, {
      ...form,
      adjustmentValue: Number(form.adjustmentValue),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Revenue &amp; Yield
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Rate &amp; Pricing Rules
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Configure seasonal, weekend, holiday, corporate, and date-wise dynamic adjustments.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Pricing Rule
        </button>
      </div>

      {/* Base Category Rates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {categories.map((c) => (
          <div key={c.id} className="bg-white border border-[#E6E0D4] rounded-xl p-5 space-y-1 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
            <div className="text-[11px] uppercase tracking-[0.1em] text-[#8A6A33] font-semibold">Base Nightly Tariff</div>
            <div className="font-medium text-[#1C1917]">{c.name}</div>
            <div className="font-serif text-2xl font-medium text-[#542B32] tabular-nums pt-0.5">
              {formatINR(c.basePrice)}
            </div>
          </div>
        ))}
      </div>

      {/* Dynamic Rules Table */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold">Rule Name</th>
                <th className="text-left px-5 py-3.5 font-semibold">Type</th>
                <th className="text-left px-5 py-3.5 font-semibold">Scope</th>
                <th className="text-left px-5 py-3.5 font-semibold">Window</th>
                <th className="text-left px-5 py-3.5 font-semibold">Adjustment</th>
                <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE1]">
              {rules.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-[#57534E]">
                    No dynamic rate rules added yet. Click <strong>+ Add Pricing Rule</strong> to configure weekend, seasonal, or date-wise tariffs.
                  </td>
                </tr>
              ) : (
                rules.map((r) => {
                  const cat = categories.find((c) => c.id === r.categoryId);
                  const dayLabels = (r.daysOfWeek || []).map((d) => WEEKDAYS.find((w) => w.day === d)?.label).filter(Boolean);
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">
                        <div>{r.name}</div>
                        {dayLabels.length > 0 && (
                          <div className="text-[11px] text-[#8A6A33] mt-0.5">{dayLabels.join(', ')}</div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs">{r.type}</td>
                      <td className="px-5 py-3 text-xs">{r.categoryId === 'ALL' ? 'All Categories' : cat?.name}</td>
                      <td className="px-5 py-3 text-xs tabular-nums text-slate-600">
                        {r.startDate && r.endDate ? `${r.startDate} → ${r.endDate}` : 'Recurring'}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-semibold tabular-nums">
                        {r.adjustmentType === 'Percentage'
                          ? `${r.adjustmentValue > 0 ? '+' : ''}${r.adjustmentValue}%`
                          : `Set ${formatINR(r.adjustmentValue)}/nt`}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={r.active ? 'Active' : 'Inactive'} />
                      </td>
                      <td className="px-5 py-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setForm({ ...r, daysOfWeek: r.daysOfWeek || [] });
                            setModalOpen(true);
                          }}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRateRule(r.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Rate Rule' : 'New Rate Rule'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rule Name *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rule Type</label>
              <select
                value={form.type}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setForm({
                    ...form,
                    type: nextType,
                    daysOfWeek: nextType === 'Weekend' ? [0, 5, 6] : [],
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option>Seasonal</option>
                <option>Weekend</option>
                <option>Holiday</option>
                <option>Corporate</option>
                <option>Date-wise</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category Scope</label>
              <select
                value={form.categoryId}
                disabled={Boolean(form.id)}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              >
                {!form.id && <option value="ALL">All Categories</option>}
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
                <select value={form.adjustmentType} onChange={(e) => setForm({ ...form, adjustmentType: e.target.value })} className="w-full px-2 py-2 text-sm border border-slate-300 rounded-lg">
                  <option value="Percentage">% Adjust (+ / -)</option>
                  <option value="Fixed">Fixed Rate (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {form.adjustmentType === 'Fixed' ? 'Nightly Price (₹)' : 'Change (%)'}
                </label>
                <input type="number" required value={form.adjustmentValue} onChange={(e) => setForm({ ...form, adjustmentValue: e.target.value })} className="w-full px-2 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
              <input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Active Days of Week (leave unchecked for all days)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((w) => {
                const selected = (form.daysOfWeek || []).includes(w.day);
                return (
                  <button
                    key={w.day}
                    type="button"
                    onClick={() => {
                      const prev = form.daysOfWeek || [];
                      const next = selected ? prev.filter((d) => d !== w.day) : [...prev, w.day].sort();
                      setForm({ ...form, daysOfWeek: next });
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                      selected
                        ? 'bg-[#542B32] text-white border-[#542B32]'
                        : 'bg-white text-[#57534E] border-slate-300'
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#57534E] mt-1.5">
              {form.adjustmentType === 'Fixed'
                ? 'Fixed Rate overrides the suite nightly price to this exact ₹ amount on matching dates.'
                : '% Adjust increases (e.g. +20) or discounts (e.g. -10) the suite base price on matching dates.'}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
            <span>Rule Active</span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save Rule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
