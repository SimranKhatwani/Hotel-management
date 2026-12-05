import React, { useState } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { Plus, RotateCcw, FileText } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatINR } from '../../utils/hotelLogic';

export default function PaymentsBillingPage() {
  const { tenant } = useOutletContext();
  const { state, recordManualPayment, refundPayment } = useHotelSaaS();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [manualModal, setManualModal] = useState(false);

  const tenantPayments = state.payments.filter((p) => p.tenantId === tenant.id);
  const tenantBookings = state.bookings.filter((b) => b.tenantId === tenant.id && b.status !== 'Cancelled');

  const [form, setForm] = useState({
    bookingId: tenantBookings[0]?.id || '',
    amount: 5000,
    method: 'UPI',
    notes: 'Manual front desk settlement',
  });

  const filtered = tenantPayments.filter((p) => statusFilter === 'ALL' || p.status === statusFilter);
  const totalCollected = tenantPayments
    .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const totalGst = tenantPayments
    .filter((p) => p.status === 'Paid')
    .reduce((s, p) => s + Number(p.gstAmount || 0), 0);

  const handleRecord = async (e) => {
    e.preventDefault();
    const res = await recordManualPayment(tenant.id, form);
    if (res.ok) setManualModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Treasury &amp; GST Ledger
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Payments &amp; GST Billing
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Track folio payments, record manual collections, simulate refunds, and inspect GST invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setManualModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Record Payment
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="text-xs font-medium text-[#78716C]">Total Collected</div>
          <div className="font-serif text-3xl font-medium text-[#542B32] mt-1.5 tabular-nums">
            {formatINR(totalCollected)}
          </div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="text-xs font-medium text-[#78716C]">GST Collected (Output Tax)</div>
          <div className="font-serif text-3xl font-medium text-[#1C1917] mt-1.5 tabular-nums">
            {formatINR(totalGst)}
          </div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="text-xs font-medium text-[#78716C]">Transactions Count</div>
          <div className="font-serif text-3xl font-medium text-[#1C1917] mt-1.5 tabular-nums">
            {tenantPayments.length}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {['ALL', 'Paid', 'Partially Paid', 'Pending', 'Refunded'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              statusFilter === s
                ? 'bg-[#542B32] text-white border-[#542B32]'
                : 'bg-white text-[#57534E] border-[#E6E0D4] hover:text-[#1C1917]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold">Payment ID</th>
                <th className="text-left px-5 py-3.5 font-semibold">Booking</th>
                <th className="text-left px-5 py-3.5 font-semibold">Guest</th>
                <th className="text-left px-5 py-3.5 font-semibold">Method</th>
                <th className="text-left px-5 py-3.5 font-semibold">Date</th>
                <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                <th className="text-right px-5 py-3.5 font-semibold">GST</th>
                <th className="text-right px-5 py-3.5 font-semibold">Amount</th>
                <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE1]">
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-mono text-xs font-semibold">{p.id}</td>
                  <td className="px-5 py-3 font-mono text-xs text-amber-800">{p.bookingId}</td>
                  <td className="px-5 py-3 font-medium">{p.guestName}</td>
                  <td className="px-5 py-3 text-xs">{p.method}</td>
                  <td className="px-5 py-3 text-xs tabular-nums text-slate-500">{p.date}</td>
                  <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{formatINR(p.gstAmount)}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">{formatINR(p.amount)}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                    <Link
                      to={`/booking/confirmation/${p.bookingId}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50"
                    >
                      <FileText className="w-3.5 h-3.5" /> Invoice
                    </Link>
                    {p.status === 'Paid' && (
                      <button
                        type="button"
                        onClick={() => refundPayment(p.id)}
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

      <Modal open={manualModal} onClose={() => setManualModal(false)} title="Record Manual Payment">
        <form onSubmit={handleRecord} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reservation</label>
            <select
              value={form.bookingId}
              onChange={(e) => setForm({ ...form, bookingId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {tenantBookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} — {b.guestName} (Bal: {formatINR(Math.max(0, b.pricing.totalAmount - b.paidAmount))})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (INR) *</label>
              <input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option>UPI</option>
                <option>Credit Card</option>
                <option>Debit Card</option>
                <option>Cash</option>
                <option>Net Banking</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setManualModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
