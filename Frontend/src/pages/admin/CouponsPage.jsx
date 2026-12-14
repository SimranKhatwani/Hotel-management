import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { Modal, ConfirmDialog } from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { formatINR } from '../../utils/hotelLogic';

const CONDITION_LABELS = {
  NONE: 'Any Booking (Unlimited per guest)',
  FIRST_BOOKING: 'First Booking Only (1st Stay)',
  LIMITED_USES: 'Max Uses Per Guest',
};

function formatCouponCondition(coupon) {
  const cond = coupon?.conditionType || 'NONE';
  const limit = coupon?.perUserLimit;
  if (cond === 'FIRST_BOOKING') {
    return 'First Booking Only (1×)';
  }
  if (limit !== null && limit !== undefined && limit !== '' && Number(limit) > 0) {
    return `Max ${limit}× per guest`;
  }
  return 'Any Booking · Unlimited';
}

export default function CouponsPage() {
  const { tenant, plan } = useOutletContext();
  const { state, hasPlanFeature, saveCoupon, deleteCoupon } = useHotelSaaS();

  const allowed = hasPlanFeature(tenant.id, 'coupons');
  const coupons = state.coupons.filter((c) => c.tenantId === tenant.id || c.tenantId === 'ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [form, setForm] = useState({
    id: null,
    code: '',
    title: '',
    discountType: 'Percentage',
    discountValue: 10,
    minBookingAmount: 15000,
    maxDiscount: '',
    startDate: '2026-01-01',
    expiryDate: '2027-12-31',
    usageLimit: '',
    conditionType: 'NONE',
    perUserLimit: '',
    usedCount: 0,
    applicableCategoryIds: ['ALL'],
    active: true,
  });

  if (!allowed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <h1 className="text-xl font-bold text-slate-900">Coupons &amp; Offers Locked</h1>
        <p className="text-sm text-slate-500">
          Your current <strong>{plan?.name}</strong> subscription does not include promotional coupon management.
        </p>
      </div>
    );
  }

  const openAdd = () => {
    setForm({
      id: null,
      code: '',
      title: '',
      discountType: 'Percentage',
      discountValue: 10,
      minBookingAmount: 3000,
      maxDiscount: '',
      startDate: '2026-01-01',
      expiryDate: '2027-12-31',
      usageLimit: '',
      conditionType: 'NONE',
      perUserLimit: '',
      usedCount: 0,
      applicableCategoryIds: ['ALL'],
      active: true,
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveCoupon(tenant.id, {
      ...form,
      tenantId: form.id ? form.tenantId : tenant.id,
      discountValue: Number(form.discountValue),
      minBookingAmount: Number(form.minBookingAmount || 0),
      maxDiscount: form.maxDiscount !== '' && form.maxDiscount !== null ? Number(form.maxDiscount) : null,
      usageLimit: form.usageLimit !== '' && form.usageLimit !== null ? Number(form.usageLimit) : null,
      conditionType: form.conditionType || 'NONE',
      perUserLimit:
        form.conditionType === 'FIRST_BOOKING'
          ? Math.max(1, Number(form.perUserLimit || 1))
          : form.perUserLimit !== '' && form.perUserLimit !== null
          ? Number(form.perUserLimit)
          : null,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Promotions &amp; Privileges
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Coupons &amp; Promotional Offers
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Active codes validate live during customer checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Create Coupon
        </button>
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold">Code</th>
                <th className="text-left px-5 py-3.5 font-semibold">Offer Title</th>
                <th className="text-left px-5 py-3.5 font-semibold">Benefit</th>
                <th className="text-left px-5 py-3.5 font-semibold">Condition</th>
                <th className="text-left px-5 py-3.5 font-semibold">Min Spend</th>
                <th className="text-left px-5 py-3.5 font-semibold">Validity</th>
                <th className="text-right px-5 py-3.5 font-semibold">Usage</th>
                <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE1]">
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 font-mono text-xs font-bold text-slate-900">{c.code}</td>
                  <td className="px-5 py-3 font-medium">
                    {c.title}
                    {c.tenantId === 'ALL' && <span className="text-[11px] text-slate-400 ml-1">(Platform)</span>}
                  </td>
                  <td className="px-5 py-3 text-xs tabular-nums">
                    {c.discountType === 'Percentage'
                      ? `${c.discountValue}%${c.maxDiscount ? ` (max ${formatINR(c.maxDiscount)})` : ''}`
                      : formatINR(c.discountValue)}
                  </td>
                  <td className="px-5 py-3 text-xs">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-medium ${
                        c.conditionType === 'FIRST_BOOKING'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : c.perUserLimit
                          ? 'bg-slate-100 text-slate-700 border border-slate-200'
                          : 'text-slate-500'
                      }`}
                    >
                      {formatCouponCondition(c)}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs tabular-nums">{formatINR(c.minBookingAmount)}</td>
                  <td className="px-5 py-3 text-xs tabular-nums text-slate-600">{c.startDate} → {c.expiryDate}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">
                    {c.usedCount}/{c.usageLimit ? c.usageLimit : '∞'}
                  </td>
                  <td className="px-5 py-3"><StatusBadge status={c.active ? 'Active' : 'Inactive'} /></td>
                  <td className="px-5 py-3 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => {
                        setForm({
                          ...c,
                          maxDiscount: c.maxDiscount ?? '',
                          usageLimit: c.usageLimit ?? '',
                          conditionType: c.conditionType || 'NONE',
                          perUserLimit: c.perUserLimit ?? '',
                        });
                        setModalOpen(true);
                      }}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(c.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Coupon' : 'Create Coupon'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Coupon Code *</label>
              <input type="text" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono uppercase" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
              <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Discount Type</label>
              <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option value="Percentage">Percentage (%)</option>
                <option value="Fixed">Fixed Amount (INR)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Value *</label>
              <input type="number" required min={1} value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Min Booking (INR)</label>
              <input type="number" min={0} value={form.minBookingAmount} onChange={(e) => setForm({ ...form, minBookingAmount: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Max Discount (INR)</label>
              <input type="number" min={0} placeholder="Optional" value={form.maxDiscount ?? ''} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Condition Category</label>
              <select
                value={form.conditionType || 'NONE'}
                onChange={(e) => {
                  const nextCond = e.target.value;
                  setForm({
                    ...form,
                    conditionType: nextCond,
                    perUserLimit: nextCond === 'FIRST_BOOKING' ? '1' : form.perUserLimit,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(CONDITION_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Max Applications Per Guest <span className="text-slate-400">(Optional)</span>
              </label>
              <input
                type="number"
                min={1}
                disabled={form.conditionType === 'FIRST_BOOKING'}
                placeholder={
                  form.conditionType === 'FIRST_BOOKING'
                    ? '1 (First booking only)'
                    : 'Leave blank for unlimited'
                }
                value={form.conditionType === 'FIRST_BOOKING' ? 1 : form.perUserLimit ?? ''}
                onChange={(e) => setForm({ ...form, perUserLimit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Expiry Date</label>
              <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Total Hotel Redemptions <span className="text-slate-400">(Optional)</span>
              </label>
              <input
                type="number"
                min={1}
                placeholder="Unlimited"
                value={form.usageLimit ?? ''}
                onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
            <span>Coupon Active</span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save Coupon</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteCoupon(deleteId)}
        title="Delete Coupon?"
        message="This promotional code will no longer be valid at checkout."
        confirmLabel="Delete Coupon"
      />
    </div>
  );
}
