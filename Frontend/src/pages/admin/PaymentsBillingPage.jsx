import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, RotateCcw, FileText, XCircle, Printer, Download } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatINR } from '../../utils/hotelLogic';

export default function PaymentsBillingPage() {
  const { tenant } = useOutletContext();
  const { state, recordManualPayment, refundPayment, cancelRefund } = useHotelSaaS();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [manualModal, setManualModal] = useState(false);
  const [invoicePayment, setInvoicePayment] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('Refunded by Hotel Admin');
  const [cancelRefundTarget, setCancelRefundTarget] = useState(null);
  const [cancelRefundReason, setCancelRefundReason] = useState('Refund cancelled by Hotel Admin');
  const [actionBusy, setActionBusy] = useState(false);

  const tenantPayments = state.payments.filter((p) => p.tenantId === tenant.id);
  const tenantBookings = state.bookings.filter((b) => b.tenantId === tenant.id && b.status !== 'Cancelled');

  const [form, setForm] = useState({
    bookingId: tenantBookings[0]?.id || '',
    amount: 5000,
    method: 'UPI',
    notes: 'Manual front desk settlement',
  });

  const parentPaymentIds = new Set(
    tenantPayments.filter((p) => p.paymentType !== 'REFUND').map((p) => String(p.id))
  );
  const consolidatedPayments = tenantPayments.filter((p) => {
    if (p.paymentType === 'REFUND' && p.parentPaymentId && parentPaymentIds.has(String(p.parentPaymentId))) {
      return false;
    }
    if (p.status === 'Cancelled') {
      return false;
    }
    return true;
  });

  const filtered = consolidatedPayments.filter((p) => statusFilter === 'ALL' || p.status === statusFilter);
  const totalCollected = consolidatedPayments
    .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
    .reduce((s, p) => s + Math.max(0, Number(p.amount || 0) - Number(p.refundedAmount || 0)), 0);
  const totalGst = consolidatedPayments
    .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
    .reduce((s, p) => s + Number(p.gstAmount || 0), 0);

  const invoiceBooking = invoicePayment
    ? state.bookings.find((b) => String(b.id) === String(invoicePayment.bookingId)) || null
    : null;

  const handleConfirmRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget || actionBusy) return;
    setActionBusy(true);
    const res = await refundPayment(refundTarget.id, undefined, refundReason);
    setActionBusy(false);
    if (res?.ok) {
      setRefundTarget(null);
      setRefundReason('Refunded by Hotel Admin');
    }
  };

  const handleConfirmCancelRefund = async (e) => {
    e.preventDefault();
    if (!cancelRefundTarget || actionBusy) return;
    setActionBusy(true);
    const res = await cancelRefund(cancelRefundTarget.id, cancelRefundReason);
    setActionBusy(false);
    if (res?.ok) {
      setCancelRefundTarget(null);
      setCancelRefundReason('Refund cancelled by Hotel Admin');
    }
  };

  const handleDownloadInvoice = (payment, booking) => {
    if (!payment) return;
    const gstRate = booking?.pricing?.gstRate ?? tenant?.gstRate ?? 12;
    const roomTariff = booking?.pricing?.baseSubtotal ?? Math.max(0, Number(payment.amount || 0) - Number(payment.gstAmount || 0));
    const mealCost = booking?.pricing?.mealPlanCost || 0;
    const discountAmt = booking?.pricing?.discountAmount || 0;
    const gstAmt = booking?.pricing?.gstAmount ?? payment.gstAmount ?? 0;
    const totalAmt = booking?.pricing?.totalAmount ?? payment.amount ?? 0;
    const refNo = booking?.bookingNumber || payment.bookingNumber || payment.bookingId || payment.id;
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice - ${refNo}</title>
  <style>
    body { font-family: Georgia, serif; max-width: 760px; margin: 40px auto; color: #1c1917; padding: 24px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #542B32; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 24px; color: #542B32; font-weight: bold; }
    .meta { text-align: right; font-family: sans-serif; font-size: 13px; color: #57534e; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; font-family: sans-serif; font-size: 14px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #e7e5e4; text-align: left; }
    .right { text-align: right; }
    .total-row td { font-weight: bold; font-size: 16px; border-top: 2px solid #542B32; border-bottom: none; color: #542B32; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${tenant?.name || 'Grand Heritage Hotel'}</div>
      <div style="font-family:sans-serif;font-size:13px;color:#57534e;margin-top:4px;">${tenant?.location || ''} ${tenant?.gstin ? `• GSTIN: ${tenant.gstin}` : ''}</div>
    </div>
    <div class="meta">
      <div><strong>Tax Invoice</strong></div>
      <div>Booking Ref: ${refNo}</div>
      <div>Payment ID: ${payment.id}</div>
      <div>Date: ${payment.date || new Date().toISOString().slice(0, 10)}</div>
    </div>
  </div>
  <p style="font-family:sans-serif;font-size:14px;"><strong>Billed To:</strong> ${payment.guestName || booking?.guestName || 'Guest'} • Status: ${payment.status}</p>
  <table>
    <thead><tr><th>Description</th><th class="right">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>Room Tariff ${booking?.roomTypeName ? `(${booking.roomTypeName})` : ''}</td><td class="right">${formatINR(roomTariff)}</td></tr>
      ${mealCost > 0 ? `<tr><td>Meal Plan (${booking?.mealPlanLabel || 'Included'})</td><td class="right">${formatINR(mealCost)}</td></tr>` : ''}
      ${discountAmt > 0 ? `<tr><td>Promotional Discount</td><td class="right">-${formatINR(discountAmt)}</td></tr>` : ''}
      <tr><td>GST (${gstRate}%)</td><td class="right">${formatINR(gstAmt)}</td></tr>
      <tr class="total-row"><td>Total (${payment.method} — ${payment.status})</td><td class="right">${formatINR(totalAmt)}</td></tr>
    </tbody>
  </table>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Tax-Invoice-${refNo}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
            {consolidatedPayments.length}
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
                  <td className="px-5 py-3 font-mono text-xs font-semibold" title={p.id}>{p.ticketNumber || p.id}</td>
                  <td className="px-5 py-3 font-mono text-xs text-amber-800" title={p.bookingNumber || p.bookingId}>{p.bookingTicketNumber || p.bookingNumber || p.bookingId}</td>
                  <td className="px-5 py-3 font-medium">{p.guestName || 'Guest'}</td>
                  <td className="px-5 py-3 text-xs">{p.method}</td>
                  <td className="px-5 py-3 text-xs tabular-nums text-slate-500">{p.date}</td>
                  <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{formatINR(p.gstAmount)}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">{formatINR(p.amount)}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => setInvoicePayment(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Invoice
                    </button>
                    {(p.status === 'Paid' || p.status === 'Partially Paid') && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundReason('Refunded by Hotel Admin');
                          setRefundTarget(p);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-purple-200 text-purple-700 rounded hover:bg-purple-50 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Refund
                      </button>
                    )}
                    {p.status === 'Refunded' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelRefundReason('Refund cancelled by Hotel Admin');
                          setCancelRefundTarget(p);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-amber-200 text-amber-800 rounded hover:bg-amber-50 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" /> Cancel Refund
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

      <Modal open={!!refundTarget} onClose={() => !actionBusy && setRefundTarget(null)} title="Confirm Payment Refund">
        {refundTarget && (
          <form onSubmit={handleConfirmRefund} className="space-y-4">
            <div className="rounded-lg bg-[#FBF9F4] border border-[#E6E0D4] p-3.5 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-[#78716C]">Booking Ref</span>
                <span className="font-mono font-semibold text-[#542B32]">{refundTarget.bookingTicketNumber || refundTarget.bookingNumber || refundTarget.bookingId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#78716C]">Guest</span>
                <span className="font-medium">{refundTarget.guestName || 'Guest'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#78716C]">Refund Amount (incl. GST {formatINR(refundTarget.gstAmount)})</span>
                <span className="font-semibold text-[#1C1917]">{formatINR(Math.max(0, refundTarget.amount - (refundTarget.refundedAmount || 0)))}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Refund Reason</label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason for issuing refund"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <p className="text-xs text-[#78716C]">The guest will receive a real-time notification once this refund is processed.</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" disabled={actionBusy} onClick={() => setRefundTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={actionBusy} className="px-5 py-2 text-sm bg-purple-700 text-white rounded-lg cursor-pointer disabled:opacity-60">
                {actionBusy ? 'Processing...' : 'Confirm Refund'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!cancelRefundTarget} onClose={() => !actionBusy && setCancelRefundTarget(null)} title="Cancel Refund & Restore Payment">
        {cancelRefundTarget && (
          <form onSubmit={handleConfirmCancelRefund} className="space-y-4">
            <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-3.5 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-[#78716C]">Booking Ref</span>
                <span className="font-mono font-semibold text-[#542B32]">{cancelRefundTarget.bookingTicketNumber || cancelRefundTarget.bookingNumber || cancelRefundTarget.bookingId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#78716C]">Guest</span>
                <span className="font-medium">{cancelRefundTarget.guestName || 'Guest'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#78716C]">Amount to Restore (incl. GST {formatINR(cancelRefundTarget.gstAmount)})</span>
                <span className="font-semibold text-[#1C1917]">{formatINR(cancelRefundTarget.amount)}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cancellation Note</label>
              <input
                type="text"
                value={cancelRefundReason}
                onChange={(e) => setCancelRefundReason(e.target.value)}
                placeholder="Reason for cancelling refund"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <p className="text-xs text-[#78716C]">This cancels the refund entry, restores payment status to Paid, recalculates the folio/GST, and notifies the customer.</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" disabled={actionBusy} onClick={() => setCancelRefundTarget(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg cursor-pointer">Keep Refunded</button>
              <button type="submit" disabled={actionBusy} className="px-5 py-2 text-sm bg-[#542B32] text-white rounded-lg cursor-pointer disabled:opacity-60">
                {actionBusy ? 'Restoring...' : 'Confirm Cancel Refund'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!invoicePayment} onClose={() => setInvoicePayment(null)} title="Tax Invoice">
        {invoicePayment && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-[#E6E0D4] pb-3">
              <div>
                <h3 className="font-serif text-lg text-[#542B32] font-medium">{tenant?.name || 'Hotel'}</h3>
                <p className="text-xs text-[#78716C]">{tenant?.location || ''}{tenant?.gstin ? ` • GSTIN: ${tenant.gstin}` : ''}</p>
              </div>
              <StatusBadge status={invoicePayment.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FBF9F4] border border-[#E6E0D4] rounded-lg p-3">
              <div>
                <span className="text-[#78716C] block">Booking Reference</span>
                <span className="font-mono font-semibold text-[#542B32]">{invoicePayment.bookingTicketNumber || invoicePayment.bookingNumber || invoicePayment.bookingId}</span>
              </div>
              <div>
                <span className="text-[#78716C] block">Guest Name</span>
                <span className="font-medium text-[#1C1917]">{invoicePayment.guestName || invoiceBooking?.guestName || 'Guest'}</span>
              </div>
              <div>
                <span className="text-[#78716C] block">Payment Ticket</span>
                <span className="font-mono text-[#1C1917]">{invoicePayment.ticketNumber || invoicePayment.id}</span>
              </div>
              <div>
                <span className="text-[#78716C] block">Method & Date</span>
                <span className="text-[#1C1917]">{invoicePayment.method} • {invoicePayment.date}</span>
              </div>
            </div>

            <div className="border border-[#E6E0D4] rounded-lg divide-y divide-[#F0ECE3] text-sm">
              <div className="flex justify-between px-3.5 py-2.5">
                <span className="text-[#57534E]">Room Tariff {invoiceBooking?.roomTypeName ? `(${invoiceBooking.roomTypeName})` : ''}</span>
                <span className="font-mono">{formatINR(invoiceBooking?.pricing?.baseSubtotal ?? Math.max(0, invoicePayment.amount - invoicePayment.gstAmount))}</span>
              </div>
              {Number(invoiceBooking?.pricing?.mealPlanCost || 0) > 0 && (
                <div className="flex justify-between px-3.5 py-2.5">
                  <span className="text-[#57534E]">Meal Plan ({invoiceBooking.mealPlanLabel || 'Included'})</span>
                  <span className="font-mono">{formatINR(invoiceBooking.pricing.mealPlanCost)}</span>
                </div>
              )}
              {Number(invoiceBooking?.pricing?.discountAmount || 0) > 0 && (
                <div className="flex justify-between px-3.5 py-2.5 text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">-{formatINR(invoiceBooking.pricing.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between px-3.5 py-2.5">
                <span className="text-[#57534E]">GST ({invoiceBooking?.pricing?.gstRate ?? tenant?.gstRate ?? 12}%)</span>
                <span className="font-mono">{formatINR(invoiceBooking?.pricing?.gstAmount ?? invoicePayment.gstAmount)}</span>
              </div>
              <div className="flex justify-between px-3.5 py-3 bg-[#FBF9F4] font-semibold text-[#542B32]">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(invoiceBooking?.pricing?.totalAmount ?? invoicePayment.amount)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#E6E0D4] rounded-lg hover:bg-slate-50 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button type="button" onClick={() => handleDownloadInvoice(invoicePayment, invoiceBooking)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs bg-[#542B32] text-white rounded-lg cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Download Invoice
              </button>
              <button type="button" onClick={() => setInvoicePayment(null)} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">Close</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
