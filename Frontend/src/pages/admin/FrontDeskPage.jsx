import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { UserCheck, LogOut, Plus } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { TODAY, formatINR } from '../../utils/hotelLogic';

export default function FrontDeskPage() {
  const { tenant } = useOutletContext();
  const { state, checkInBooking, checkOutBooking, showToast } = useHotelSaaS();

  const [tab, setTab] = useState('arrivals');
  const [checkInModal, setCheckInModal] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [payMethod, setPayMethod] = useState('Credit Card');

  const [checkOutModal, setCheckOutModal] = useState(null);
  const [extraTitle, setExtraTitle] = useState('');
  const [extraAmount, setExtraAmount] = useState('');
  const [extraChargesList, setExtraChargesList] = useState([]);
  const [checkoutPayAmount, setCheckoutPayAmount] = useState(0);

  const tenantBookings = state.bookings.filter((b) => b.tenantId === tenant.id);
  const tenantRooms = state.rooms.filter((r) => r.tenantId === tenant.id && !r.archived);

  const arrivals = tenantBookings.filter(
    (b) => ['Confirmed', 'Pending'].includes(b.status) && b.checkIn <= TODAY
  );
  const currentStays = tenantBookings.filter((b) => b.status === 'Checked-in');

  const openCheckIn = (booking) => {
    setCheckInModal(booking);
    setSelectedRoomId(booking.assignedRoomIds?.[0] || '');
    const remaining = Math.max(0, booking.pricing.totalAmount - (booking.paidAmount || 0));
    setAdvanceAmount(remaining);
    setPayMethod('Credit Card');
  };

  const handleConfirmCheckIn = async (e) => {
    e.preventDefault();
    const res = await checkInBooking({
      bookingId: checkInModal.id,
      assignedRoomId: selectedRoomId,
      advanceAmount: Number(advanceAmount),
      paymentMethod: payMethod,
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setCheckInModal(null);
  };

  const openCheckOut = (booking) => {
    setCheckOutModal(booking);
    setExtraChargesList([]);
    setExtraTitle('');
    setExtraAmount('');
    setCheckoutPayAmount(Math.max(0, booking.pricing.totalAmount - (booking.paidAmount || 0)));
  };

  const addExtraChargeRow = () => {
    if (!extraTitle.trim() || !extraAmount) return;
    const amt = Number(extraAmount);
    setExtraChargesList((prev) => [
      ...prev,
      { id: `ext-${Date.now()}`, title: extraTitle.trim(), amount: amt, date: TODAY },
    ]);
    setCheckoutPayAmount((prev) => Number(prev) + Math.round(amt * (1 + (checkOutModal?.pricing?.gstRate || 18) / 100)));
    setExtraTitle('');
    setExtraAmount('');
  };

  const handleConfirmCheckOut = async (e) => {
    e.preventDefault();
    const res = await checkOutBooking({
      bookingId: checkOutModal.id,
      extraChargesToAdd: extraChargesList,
      paymentAmount: Number(checkoutPayAmount),
      paymentMethod: payMethod,
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setCheckOutModal(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Guest Concierge Desk
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Front Desk Operations
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Manage guest arrivals, room assignments, extra folio charges, and check-out cleaning handoff.
          </p>
        </div>

        <div className="flex gap-1 p-1 bg-white border border-[#E6E0D4] rounded-lg shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <button
            type="button"
            onClick={() => setTab('arrivals')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === 'arrivals' ? 'bg-[#542B32] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Arrivals ({arrivals.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('stays')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === 'stays' ? 'bg-[#542B32] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Current Stays &amp; Departures ({currentStays.length})
          </button>
        </div>
      </div>

      {tab === 'arrivals' ? (
        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                <tr>
                  <th className="text-left px-5 py-3.5 font-semibold">Booking</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Guest</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Suite</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Assigned Room</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Payment</th>
                  <th className="text-right px-5 py-3.5 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE1]">
                {arrivals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-[#78716C] text-sm">
                      All scheduled arrivals have been checked in.
                    </td>
                  </tr>
                ) : (
                  arrivals.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF8F4]/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#542B32]">{b.id}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#1C1917]">{b.guestName}</div>
                        <div className="text-xs text-[#78716C]">{b.guestPhone}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#57534E]">{b.categoryName}</td>
                      <td className="px-5 py-3.5 font-mono text-xs">Room {b.roomNumbers.join(', ')}</td>
                      <td className="px-5 py-3.5"><StatusBadge status={b.paymentStatus} /></td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openCheckIn(b)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> Check In
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                <tr>
                  <th className="text-left px-5 py-3">Booking</th>
                  <th className="text-left px-5 py-3">Guest</th>
                  <th className="text-left px-5 py-3">Room</th>
                  <th className="text-left px-5 py-3">Check-out Date</th>
                  <th className="text-right px-5 py-3">Balance Due</th>
                  <th className="text-right px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentStays.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500 text-sm">
                      No active checked-in guests at the moment.
                    </td>
                  </tr>
                ) : (
                  currentStays.map((b) => {
                    const balance = Math.max(0, b.pricing.totalAmount - (b.paidAmount || 0));
                    return (
                      <tr key={b.id}>
                        <td className="px-5 py-3 font-mono text-xs font-semibold">{b.id}</td>
                        <td className="px-5 py-3 font-medium">{b.guestName}</td>
                        <td className="px-5 py-3 font-mono text-xs">Room {b.roomNumbers.join(', ')}</td>
                        <td className="px-5 py-3 text-xs tabular-nums">
                          {b.checkOut} {b.checkOut === TODAY && <span className="text-amber-700 font-semibold">(Today)</span>}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatINR(balance)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openCheckOut(b)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded-lg cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" /> Check Out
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
      )}

      {/* Check-In Modal */}
      <Modal
        open={Boolean(checkInModal)}
        onClose={() => setCheckInModal(null)}
        title={`Check-in Guest · ${checkInModal?.id || ''}`}
      >
        {checkInModal && (
          <form onSubmit={handleConfirmCheckIn} className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm space-y-1">
              <div><strong>Guest:</strong> {checkInModal.guestName}</div>
              <div className="text-xs text-slate-500">
                {checkInModal.categoryName} · {checkInModal.checkIn} → {checkInModal.checkOut}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assign Room</label>
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {tenantRooms
                  .filter((r) => r.categoryId === checkInModal.categoryId || r.id === selectedRoomId)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.roomNumber} ({r.status})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Collect Advance / Balance (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option>Credit Card</option>
                  <option>UPI</option>
                  <option>Cash</option>
                  <option>Debit Card</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCheckInModal(null)} className="px-4 py-2 text-sm border rounded-lg">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">
                Confirm Check-in
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Check-Out Modal */}
      <Modal
        open={Boolean(checkOutModal)}
        onClose={() => setCheckOutModal(null)}
        title={`Check-out & Final Folio · ${checkOutModal?.id || ''}`}
        size="lg"
      >
        {checkOutModal && (
          <form onSubmit={handleConfirmCheckOut} className="space-y-5">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm flex justify-between items-center">
              <div>
                <div className="font-semibold text-slate-900">{checkOutModal.guestName}</div>
                <div className="text-xs text-slate-500">
                  Room {checkOutModal.roomNumbers.join(', ')} · Current Folio {formatINR(checkOutModal.pricing.totalAmount)} · Paid {formatINR(checkOutModal.paidAmount)}
                </div>
              </div>
              <StatusBadge status={checkOutModal.paymentStatus} />
            </div>

            {/* Extra Charges */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Add Extra Charges (Minibar / Spa / Late Checkout)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={extraTitle}
                  onChange={(e) => setExtraTitle(e.target.value)}
                  placeholder="Charge description"
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  value={extraAmount}
                  onChange={(e) => setExtraAmount(e.target.value)}
                  placeholder="INR"
                  className="w-28 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={addExtraChargeRow}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
              {extraChargesList.length > 0 && (
                <div className="text-xs text-slate-600 space-y-1 pt-1">
                  {extraChargesList.map((ex) => (
                    <div key={ex.id} className="flex justify-between">
                      <span>+ {ex.title}</span>
                      <span className="font-mono tabular-nums">{formatINR(ex.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Final Settlement Payment (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={checkoutPayAmount}
                  onChange={(e) => setCheckoutPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option>Credit Card</option>
                  <option>UPI</option>
                  <option>Cash</option>
                  <option>Net Banking</option>
                </select>
              </div>
            </div>

            <div className="text-xs text-slate-500">
              Confirming check-out marks the booking Checked-out, moves Room {checkOutModal.roomNumbers.join(', ')} to <strong>Cleaning</strong>, and creates a Housekeeping task automatically.
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCheckOutModal(null)} className="px-4 py-2 text-sm border rounded-lg">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 text-sm bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg cursor-pointer">
                Complete Check-out &amp; Generate Invoice
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
