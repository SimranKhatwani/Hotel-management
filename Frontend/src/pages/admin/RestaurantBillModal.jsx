import React, { useEffect, useState } from 'react';
import { Printer, CreditCard, CheckCircle2, Receipt, BedDouble } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { adminApi } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CREDIT_CARD', label: 'Credit Card' },
  { value: 'DEBIT_CARD', label: 'Debit Card' },
  { value: 'ROOM_CHARGE', label: 'Charge to Room Folio' },
];

export default function RestaurantBillModal({
  billId,
  open,
  onClose,
  occupiedBookings = [],
  onSettled,
  showToast,
}) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState('UPI');
  const [guestName, setGuestName] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [notes, setNotes] = useState('');
  const [settling, setSettling] = useState(false);

  useEffect(() => {
    if (!open || !billId) {
      setBill(null);
      setGuestName('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    adminApi
      .getRestaurantBill(billId)
      .then((res) => {
        if (!cancelled) {
          const loaded = res?.bill || res;
          setBill(loaded);
          setGuestName(loaded?.guestName || '');
          if (occupiedBookings[0]?.id) setBookingId(occupiedBookings[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showToast?.(err.response?.data?.message || 'Could not load restaurant bill.', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, billId]);

  const handlePrint = () => {
    if (!bill) return;
    const printWin = window.open('', '_blank', 'width=480,height=760');
    if (!printWin) {
      window.print();
      return;
    }
    const hotelName = bill.propertyId?.hotelName || bill.propertyId?.name || 'Hotel Restaurant';
    const hotelAddress = [bill.propertyId?.address, bill.propertyId?.city].filter(Boolean).join(', ');
    const rowsHtml = (bill.items || [])
      .map((item) => {
        const addonText = item.addons?.length
          ? `<div style="font-size:11px;color:#57534E;">+ ${item.addons.map((a) => `${a.name} (${formatINR(a.additionalPrice)})`).join(', ')}</div>`
          : '';
        return `
          <tr>
            <td style="padding:6px 0;border-bottom:1px dashed #E6E0D4;">
              <div style="font-weight:600;">${item.name} (${item.servingName})</div>
              ${addonText}
            </td>
            <td style="padding:6px 4px;text-align:center;border-bottom:1px dashed #E6E0D4;">${item.quantity}</td>
            <td style="padding:6px 0;text-align:right;border-bottom:1px dashed #E6E0D4;">${formatINR(item.lineSubtotal)}</td>
          </tr>
        `;
      })
      .join('');
    printWin.document.write(`
      <html>
        <head>
          <title>${bill.billNumber}</title>
          <style>
            body { font-family: Georgia, serif; color: #1C1917; padding: 24px; max-width: 420px; margin: 0 auto; }
            .mono { font-family: monospace; }
            .muted { color: #57534E; font-size: 12px; }
            table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
          </style>
        </head>
        <body>
          <h2 style="margin:0;color:#542B32;">${hotelName}</h2>
          <div class="muted">${hotelAddress}</div>
          ${bill.propertyId?.GSTIN ? `<div class="muted">GSTIN: ${bill.propertyId.GSTIN}</div>` : ''}
          <hr style="border:none;border-top:1px solid #C4A46A;margin:12px 0;" />
          <div class="mono" style="font-size:13px;"><strong>Bill:</strong> ${bill.billNumber}</div>
          <div class="mono" style="font-size:12px;"><strong>Order:</strong> ${bill.orderNumber}</div>
          <div class="muted">Section: ${(bill.section || 'DINING').replaceAll('_', ' ')} · Table ${bill.tableNumber}</div>
          ${bill.guestName ? `<div class="muted">Guest: ${bill.guestName}</div>` : ''}
          <div class="muted">Date: ${new Date(bill.createdAt).toLocaleString()}</div>
          <table>
            <thead>
              <tr style="border-bottom:1px solid #1C1917;text-align:left;">
                <th style="padding:6px 0;">Item</th>
                <th style="padding:6px 4px;text-align:center;">Qty</th>
                <th style="padding:6px 0;text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div style="font-size:13px;display:flex;justify-content:space-between;margin-top:6px;">
            <span>Subtotal</span><span class="mono">${formatINR(bill.subtotal)}</span>
          </div>
          <div style="font-size:13px;display:flex;justify-content:space-between;margin-top:4px;">
            <span>Taxes (${Math.round((bill.taxRate || 0.05) * 100)}% GST)</span><span class="mono">${formatINR(bill.taxAmount)}</span>
          </div>
          <div style="font-size:16px;font-weight:bold;display:flex;justify-content:space-between;margin-top:8px;padding-top:8px;border-top:1px solid #1C1917;">
            <span>Total</span><span class="mono">${formatINR(bill.totalAmount)}</span>
          </div>
          <div class="muted" style="margin-top:12px;">
            Status: <strong>${bill.paymentStatus}</strong>${bill.paymentMethod ? ` (${bill.paymentMethod.replaceAll('_', ' ')})` : ''}
          </div>
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    printWin.print();
  };

  const handleSettle = async (e) => {
    e.preventDefault();
    if (!bill?._id) return;
    if (!guestName.trim() && method !== 'ROOM_CHARGE') {
      showToast?.('Please enter guest name to generate and settle the bill.', 'error');
      return;
    }
    setSettling(true);
    try {
      await adminApi.payRestaurantBill(bill._id, {
        method,
        ...(guestName.trim() ? { guestName: guestName.trim() } : {}),
        ...(method === 'ROOM_CHARGE' ? { bookingId } : {}),
        notes,
      });
      const refreshed = await adminApi.getRestaurantBill(bill._id);
      const updated = refreshed?.bill || refreshed;
      setBill(updated);
      setGuestName(updated?.guestName || guestName.trim());
      showToast?.('Restaurant bill settled.');
      onSettled?.();
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Failed to settle bill.', 'error');
    } finally {
      setSettling(false);
    }
  };

  const isSettled = bill && ['PAID', 'CHARGED_TO_ROOM'].includes(bill.paymentStatus);

  return (
    <Modal open={open} onClose={onClose} title={bill ? `Restaurant Bill · ${bill.billNumber}` : 'Restaurant Bill'}>
      {loading ? (
        <div className="py-10 text-center text-sm text-[#57534E]">Loading bill details...</div>
      ) : !bill ? (
        <div className="py-8 text-center text-sm text-[#57534E]">Bill unavailable.</div>
      ) : (
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-[#E6E0D4] bg-[#FAF8F4] p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-xs font-semibold text-[#542B32]">{bill.billNumber}</div>
                <div className="font-semibold text-[#1C1917]">
                  {(bill.section || 'DINING').replaceAll('_', ' ')} · Table {bill.tableNumber}
                </div>
                <div className="text-xs text-[#57534E]">
                  Order {bill.orderNumber}
                  {bill.guestName ? ` · Guest: ${bill.guestName}` : ' · Walk-in Guest'}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  isSettled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {bill.paymentStatus.replaceAll('_', ' ')}
              </span>
            </div>

            <div className="border-t border-[#E6E0D4] pt-3 space-y-2">
              {(bill.items || []).map((item, idx) => (
                <div key={`${item.menuItemId}-${idx}`} className="flex justify-between gap-3 text-xs">
                  <div>
                    <div className="font-medium text-[#1C1917]">
                      {item.quantity}x {item.name} ({item.servingName})
                    </div>
                    {item.addons?.length > 0 && (
                      <div className="text-[#57534E]">
                        + {item.addons.map((a) => `${a.name} (${formatINR(a.additionalPrice)})`).join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="font-mono font-semibold text-[#1C1917]">{formatINR(item.lineSubtotal)}</div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E6E0D4] pt-3 space-y-1 text-xs">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="font-mono">{formatINR(bill.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Taxes ({Math.round((bill.taxRate || 0.05) * 100)}% GST)</span>
                <span className="font-mono">{formatINR(bill.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#1C1917] pt-1">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(bill.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E6E0D4] text-xs font-semibold text-[#1C1917] hover:bg-[#FAF8F4] cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print / Save Bill PDF
            </button>
          </div>

          {!isSettled && bill.orderStatus !== 'CANCELLED' ? (
            <form onSubmit={handleSettle} className="rounded-xl border border-[#E6E0D4] p-4 space-y-3 bg-white">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A6A33] flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5" /> Settle Restaurant Bill
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Guest / Patron Name {method !== 'ROOM_CHARGE' ? '*' : '(Optional)'}
                </label>
                <input
                  required={method !== 'ROOM_CHARGE'}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Enter guest name for bill & receipt"
                  className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Settlement Method</label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white"
                >
                  {PAYMENT_METHODS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              {method === 'ROOM_CHARGE' && (
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1 flex items-center gap-1">
                    <BedDouble className="w-3.5 h-3.5" /> Checked-In Room Booking
                  </label>
                  <select
                    required
                    value={bookingId}
                    onChange={(e) => setBookingId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-white"
                  >
                    <option value="">Select in-house guest booking...</option>
                    {occupiedBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        Room {b.roomNumbers?.join(', ') || 'Assigned'} — {b.guestName} ({b.bookingNumber || b.id.slice(-6)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Payment Note (optional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Receipt ref or notes"
                  className="w-full px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={settling || (method === 'ROOM_CHARGE' && !bookingId)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {settling ? 'Recording Settlement...' : `Record ${method === 'ROOM_CHARGE' ? 'Room Charge' : 'Payment'} (${formatINR(bill.totalAmount)})`}
              </button>
            </form>
          ) : isSettled ? (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Settled via <strong>{(bill.paymentMethod || '').replaceAll('_', ' ')}</strong>
                {bill.paidAt ? ` on ${new Date(bill.paidAt).toLocaleString()}` : ''}.
              </span>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
