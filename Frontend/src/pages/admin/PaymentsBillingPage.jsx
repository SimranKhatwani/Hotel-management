import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, RotateCcw, FileText, XCircle } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import TaxInvoiceModal from '../../components/common/TaxInvoiceModal';
import { formatINR } from '../../utils/hotelLogic';

export default function PaymentsBillingPage() {
  const { tenant } = useOutletContext();
  const { state, recordManualPayment, refundPayment, cancelRefund } = useHotelSaaS();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [manualModal, setManualModal] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentModalError, setPaymentModalError] = useState('');
  const [invoicePayment, setInvoicePayment] = useState(null);
  const [invoiceBookingTarget, setInvoiceBookingTarget] = useState(null);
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
  const pendingDueBookings = tenantBookings.filter(
    (b) => Number(b.balanceDue ?? Math.max(0, b.pricing.totalAmount - b.paidAmount)) > 0.01
  );
  const pendingDuesTotal = pendingDueBookings.reduce(
    (s, b) => s + Number(b.balanceDue ?? Math.max(0, b.pricing.totalAmount - b.paidAmount)),
    0
  );

  const invoiceBooking = invoiceBookingTarget
    ? invoiceBookingTarget
    : invoicePayment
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

  const invoiceData =
    invoicePayment || invoiceBookingTarget
      ? (() => {
          const booking = invoiceBooking;
          const gstRate = booking?.pricing?.gstRate ?? tenant?.gstRate ?? 12;
          const roomTariff =
            booking?.pricing?.roomSubtotal ??
            Math.max(
              0,
              Number(invoicePayment?.amount || 0) - Number(invoicePayment?.gstAmount || 0)
            );
          const mealCost = Number(
            booking?.pricing?.mealPlanTotal ?? booking?.pricing?.mealPlanCost ?? 0
          );
          const extraCharges = Array.isArray(booking?.extraCharges) ? booking.extraCharges : [];
          const extrasBaseCost = Number(
            booking?.pricing?.extrasBaseTotal ?? booking?.pricing?.extrasTotal ?? 0
          );
          const extrasGrandCost = Number(booking?.pricing?.extrasTotal || 0);
          const discountAmt = Number(
            booking?.pricing?.discount ?? booking?.pricing?.discountAmount ?? 0
          );
          const gstAmt = Number(
            booking?.pricing?.gstAmount ?? invoicePayment?.gstAmount ?? 0
          );
          const totalAmt = Number(
            booking?.pricing?.totalAmount ?? invoicePayment?.amount ?? 0
          );
          const paidAmt = Number(
            booking?.paidAmount ?? (invoicePayment?.status === 'Paid' ? totalAmt : 0)
          );
          const balanceDueAmt = Number(
            booking?.balanceDue ?? Math.max(0, totalAmt - paidAmt)
          );
          const extraLines =
            extraCharges.length > 0
              ? extraCharges.map((ch) => ({
                  title: ch.description || 'Room Service / Folio Charge',
                  subtitle: `Incl. Tax: ${formatINR(ch.amount)}`,
                  qtyLabel: '1',
                  amount: Number(ch.baseAmount || ch.amount || 0),
                }))
              : extrasGrandCost > 0
              ? [
                  {
                    title: 'In-Room Dining & Ancillary Services',
                    qtyLabel: '1',
                    amount: extrasBaseCost,
                  },
                ]
              : [];
          const lineItems = [
            {
              title: `Accommodation Tariff${booking?.categoryName || booking?.roomTypeName ? ` — ${booking.categoryName || booking.roomTypeName}` : ''}`,
              subtitle: booking?.nights
                ? `${booking.nights} night(s) × ${booking.roomCount || 1} suite(s)`
                : 'Hotel Room Stay',
              qtyLabel: booking?.nights ? `${booking.nights}n` : '1',
              amount: roomTariff,
            },
            ...(mealCost > 0
              ? [
                  {
                    title: `Meal Plan (${booking?.mealPlanLabel || 'Included'})`,
                    qtyLabel: '1',
                    amount: mealCost,
                  },
                ]
              : []),
            ...extraLines,
          ];
          const refKey =
            invoicePayment?.ticketNumber ||
            booking?.ticketNumber ||
            String(invoicePayment?.id || booking?.id || '').slice(-6);
          return {
            title: 'Total Final Bill & Tax Invoice',
            hotelName: tenant?.name || 'Grand Heritage Hotel',
            hotelAddress:
              [tenant?.address, tenant?.city, tenant?.state].filter(Boolean).join(', ') ||
              tenant?.location ||
              '',
            hotelPhone: tenant?.phone || '',
            hotelEmail: tenant?.email || '',
            gstin: tenant?.gstin || '',
            invoiceNumber: `INV-${refKey}`,
            bookingRef:
              invoicePayment?.bookingTicketNumber ||
              booking?.bookingNumber ||
              booking?.ticketNumber ||
              invoicePayment?.bookingId,
            ticketNumber: invoicePayment?.ticketNumber || booking?.ticketNumber || booking?.id,
            roomLabel: booking?.roomNumbers?.length ? booking.roomNumbers.join(', ') : '',
            checkIn: booking?.checkIn || '',
            checkOut: booking?.checkOut || '',
            nights: booking?.nights || '',
            guestName: invoicePayment?.guestName || booking?.guestName || 'Guest',
            guestEmail: booking?.guestEmail || '',
            guestPhone: booking?.guestPhone || '',
            paymentMethod: invoicePayment?.method || booking?.paymentMethod || 'Pending',
            paymentStatus: invoicePayment?.status || booking?.paymentStatus || 'Pending',
            issuedDate: invoicePayment?.date || new Date().toISOString().slice(0, 10),
            lineItems,
            subtotal: Math.max(0, roomTariff + mealCost + extrasBaseCost - discountAmt),
            discountAmount: discountAmt,
            gstRate,
            gstAmount: gstAmt,
            totalAmount: totalAmt,
            paidAmount: paidAmt,
            balanceDue: balanceDueAmt,
          };
        })()
      : null;

  const openCollectModal = (booking = null) => {
    const targetBooking = booking || pendingDueBookings[0] || tenantBookings[0] || null;
    const due = targetBooking
      ? Number(
          Number(
            targetBooking.balanceDue ??
              Math.max(0, (targetBooking.pricing?.totalAmount || 0) - (targetBooking.paidAmount || 0))
          ).toFixed(2)
        )
      : 0;
    setPaymentModalError('');
    setForm({
      bookingId: targetBooking?.id || '',
      amount: due > 0 ? due : '',
      method: 'Cash',
      notes: 'Room Service & Final Folio Settlement',
    });
    setManualModal(true);
  };

  const handleRecord = async (e) => {
    e.preventDefault();
    if (savingPayment) return;
    if (!form.bookingId) {
      setPaymentModalError('Select a reservation to record payment.');
      return;
    }
    const amt = Number(form.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPaymentModalError('Enter a valid amount greater than zero.');
      return;
    }
    setPaymentModalError('');
    setSavingPayment(true);
    const res = await recordManualPayment(tenant.id, { ...form, amount: amt });
    setSavingPayment(false);
    if (res.ok) {
      setManualModal(false);
    } else {
      setPaymentModalError(res.error || 'Failed to record payment.');
    }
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
          onClick={() => openCollectModal()}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Record Payment
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="text-xs font-medium text-[#78716C]">Total Collected</div>
          <div className="font-serif text-3xl font-medium text-[#542B32] mt-1.5 tabular-nums">
            {formatINR(totalCollected)}
          </div>
        </div>
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="text-xs font-medium text-[#78716C]">Pending Dues ({pendingDueBookings.length})</div>
          <div className={`font-serif text-3xl font-medium mt-1.5 tabular-nums ${pendingDuesTotal > 0 ? 'text-amber-700' : 'text-[#173F35]'}`}>
            {formatINR(pendingDuesTotal)}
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

      {(statusFilter === 'ALL' || statusFilter === 'Pending') && pendingDueBookings.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="bg-amber-50/70 px-5 py-3.5 border-b border-amber-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg text-[#1C1917]">
                Pending Reservation &amp; Room Service Folio Balances ({pendingDueBookings.length})
              </h2>
              <p className="text-xs text-[#6B655C]">
                Includes unpaid room balances and Room Service / Dining charges posted to guest folios.
              </p>
            </div>
            <div className="text-right font-mono text-sm font-bold text-amber-800 tabular-nums">
              Due: {formatINR(pendingDuesTotal)}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                <tr>
                  <th className="text-left px-5 py-3 font-semibold">Booking</th>
                  <th className="text-left px-5 py-3 font-semibold">Guest &amp; Room</th>
                  <th className="text-right px-5 py-3 font-semibold">Room Stay</th>
                  <th className="text-right px-5 py-3 font-semibold">Room Service / Extras</th>
                  <th className="text-right px-5 py-3 font-semibold">Final Bill</th>
                  <th className="text-right px-5 py-3 font-semibold">Paid</th>
                  <th className="text-right px-5 py-3 font-semibold">Pending Due</th>
                  <th className="text-right px-5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE1]">
                {pendingDueBookings.map((b) => {
                  const due = Number(b.balanceDue ?? Math.max(0, b.pricing.totalAmount - b.paidAmount));
                  return (
                    <tr key={b.id}>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#542B32]">
                        {b.ticketNumber || b.bookingNumber}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <div className="font-semibold text-[#1C1917]">{b.guestName}</div>
                        <div className="text-[#6B655C]">Room {b.roomNumbers.join(', ')} · {b.status}</div>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">
                        {formatINR(b.pricing.roomTotalAmount ?? Math.max(0, b.pricing.totalAmount - Number(b.pricing.extrasTotal || 0)))}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-[#8A6A33]">
                        {formatINR(b.pricing.extrasTotal || 0)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatINR(b.pricing.totalAmount)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-[#173F35]">
                        {formatINR(b.paidAmount)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-bold tabular-nums text-amber-800">
                        {formatINR(due)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setInvoiceBookingTarget(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E6E0D4] rounded hover:bg-[#FAF8F4] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" /> Final Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => openCollectModal(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#542B32] text-white rounded hover:bg-[#3F1F25] cursor-pointer"
                        >
                          Collect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {['ALL', 'Paid', 'Partially Paid', 'Pending', 'Refunded'].map((s) => {
          const pendingPayCount = consolidatedPayments.filter((p) => p.status === 'Pending').length;
          const badgeCount =
            s === 'Pending' ? Math.max(pendingDueBookings.length, pendingPayCount) : null;
          return (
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
              {s}{badgeCount > 0 ? ` (${badgeCount})` : ''}
            </button>
          );
        })}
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

      <Modal open={manualModal} onClose={() => !savingPayment && setManualModal(false)} title="Collect / Record Folio Payment">
        <form onSubmit={handleRecord} className="space-y-4">
          {paymentModalError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {paymentModalError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reservation</label>
            <select
              value={form.bookingId}
              onChange={(e) => {
                const nextId = e.target.value;
                const matched = tenantBookings.find((item) => item.id === nextId);
                const nextDue = matched
                  ? Number(
                      Number(
                        matched.balanceDue ??
                          Math.max(0, (matched.pricing?.totalAmount || 0) - (matched.paidAmount || 0))
                      ).toFixed(2)
                    )
                  : form.amount;
                setForm({
                  ...form,
                  bookingId: nextId,
                  amount: nextDue > 0 ? nextDue : form.amount,
                });
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {tenantBookings.map((b) => {
                const bal = Number(
                  Number(b.balanceDue ?? Math.max(0, b.pricing.totalAmount - b.paidAmount)).toFixed(2)
                );
                return (
                  <option key={b.id} value={b.id}>
                    {b.ticketNumber || b.bookingNumber} — {b.guestName} (Room {b.roomNumbers?.join(', ')} · Due: {formatINR(bal)})
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (INR) *</label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option>Cash</option>
                <option>UPI</option>
                <option>Credit Card</option>
                <option>Debit Card</option>
                <option>Net Banking</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" disabled={savingPayment} onClick={() => setManualModal(false)} className="px-4 py-2 text-sm border rounded-lg cursor-pointer">Cancel</button>
            <button type="submit" disabled={savingPayment} className="px-5 py-2 text-sm bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg cursor-pointer disabled:opacity-60">
              {savingPayment ? 'Receiving...' : 'Receive Payment'}
            </button>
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

      <TaxInvoiceModal
        open={Boolean(invoicePayment || invoiceBookingTarget)}
        onClose={() => {
          setInvoicePayment(null);
          setInvoiceBookingTarget(null);
        }}
        invoice={invoiceData}
      />
    </div>
  );
}
