import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Lock, Trash2 } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { Modal } from '../../components/common/Modal';
import { TODAY, addDays, datesOverlap, formatDateDisplay } from '../../utils/hotelLogic';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMatrixHeaderParts(isoDate) {
  const [y, m, d] = String(isoDate || '').split('-');
  const monthLabel = MONTHS_SHORT[Math.max(0, Number(m || 1) - 1)] || m;
  return { dayMonth: `${Number(d || 1)} ${monthLabel}`, year: y || '' };
}

export default function InventoryCalendarPage() {
  const { tenant } = useOutletContext();
  const { state, addBlockedDate, removeBlockedDate } = useHotelSaaS();

  const [startDate, setStartDate] = useState(TODAY);
  const [blockModal, setBlockModal] = useState(false);
  const [blockForm, setBlockForm] = useState({
    roomId: '',
    startDate: TODAY,
    endDate: addDays(TODAY, 2),
    reason: 'Maintenance / Heritage Polish',
  });

  const rooms = state.rooms.filter((r) => r.tenantId === tenant.id && !r.archived);
  const categories = state.roomCategories.filter((c) => c.tenantId === tenant.id);
  const tenantBookings = useMemo(
    () => state.bookings
      .filter((b) => b.tenantId === tenant.id && !['Cancelled', 'Checked-out', 'No-show'].includes(b.status))
      .sort((a, b) => String(a.checkIn || '').localeCompare(String(b.checkIn || ''))),
    [state.bookings, tenant.id]
  );
  const tenantBlocks = state.blockedDates.filter((blk) => blk.tenantId === tenant.id);

  const days = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 10; i++) arr.push(addDays(startDate, i));
    return arr;
  }, [startDate]);

  const getCellStatus = (room, day) => {
    const booking = tenantBookings.find(
      (b) => (b.assignedRoomIds || []).includes(room.id) && b.checkIn <= day && b.checkOut > day
    );
    if (booking) {
      return { type: booking.status === 'Checked-in' ? 'Occupied' : 'Reserved', label: booking.guestName.split(' ')[0], booking };
    }
    const block = tenantBlocks.find(
      (blk) => blk.roomId === room.id && datesOverlap(day, addDays(day, 1), blk.startDate, blk.endDate)
    );
    if (block) return { type: 'Blocked', label: 'Blocked', block };
    if (room.status === 'Under Maintenance' || room.status === 'Out of Service') {
      return { type: 'Maintenance', label: 'Maint.' };
    }
    if (day === TODAY && room.status === 'Cleaning') {
      return { type: 'Cleaning', label: 'Cleaning' };
    }
    return { type: 'Available', label: 'Avail' };
  };

  const handleAddBlock = (e) => {
    e.preventDefault();
    if (!blockForm.roomId) return;
    addBlockedDate(tenant.id, blockForm);
    setBlockModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Allocation Matrix
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Room Inventory &amp; Availability Calendar
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            10-day room allocation matrix preventing overlapping bookings.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-[#E6E0D4] rounded-lg tabular-nums"
          />
          <button
            type="button"
            onClick={() => {
              setBlockForm({
                roomId: rooms[0]?.id || '',
                startDate: TODAY,
                endDate: addDays(TODAY, 2),
                reason: 'Scheduled Maintenance',
              });
              setBlockModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer shadow-sm"
          >
            <Lock className="w-3.5 h-3.5" /> Block Room Dates
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs text-[#57534E] bg-white border border-[#E6E0D4] rounded-xl px-4 py-3 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300" /> Available</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-sky-100 border border-sky-300" /> Occupied</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-indigo-100 border border-indigo-300" /> Reserved</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-100 border border-amber-300" /> Cleaning</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-rose-100 border border-rose-300" /> Blocked / Maint.</span>
      </div>

      {/* Active & Upcoming Reservations Summary */}
      {tenantBookings.length > 0 && (
        <div className="bg-white border border-[#E6E0D4] rounded-xl p-4 space-y-2.5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8A6A33]">
            Active &amp; Upcoming Room Bookings ({tenantBookings.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {tenantBookings.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#E6E0D4] text-xs"
              >
                <span className="font-mono font-semibold text-[#542B32]">
                  Room {(b.roomNumbers || []).join(', ') || 'Pending'}
                </span>
                <span className="text-[#57534E]">
                  {b.guestName} · <span className="tabular-nums">{formatDateDisplay(b.checkIn)} → {formatDateDisplay(b.checkOut)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setStartDate(b.checkIn)}
                  className="px-2 py-0.5 text-[11px] font-semibold text-[#542B32] border border-[#D6CFC2] rounded hover:bg-white cursor-pointer"
                >
                  View Dates
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Calendar Grid */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#FAF8F4] text-[#78716C]">
              <tr>
                <th className="text-left px-4 py-3 border-b border-[#E6E0D4] sticky left-0 bg-[#FAF8F4] min-w-[150px] font-semibold">
                  Room / Category
                </th>
                {days.map((d) => {
                  const parts = formatMatrixHeaderParts(d);
                  return (
                    <th key={d} className="px-2 py-2.5 border-b border-l border-[#E6E0D4] text-center tabular-nums min-w-[88px] font-semibold">
                      <div className="text-[#1C1917]">{parts.dayMonth}</div>
                      <div className="text-[10px] font-normal text-[#8C8479]">{parts.year}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rooms.map((rm) => {
                const cat = categories.find((c) => c.id === rm.categoryId);
                return (
                  <tr key={rm.id}>
                    <td className="px-4 py-2.5 sticky left-0 bg-white border-r border-slate-200">
                      <div className="font-mono font-semibold text-slate-900">{rm.roomNumber}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[130px]">{cat?.name}</div>
                    </td>
                    {days.map((d) => {
                      const cell = getCellStatus(rm, d);
                      const cls =
                        cell.type === 'Occupied'
                          ? 'bg-sky-50 text-sky-900 border-sky-200'
                          : cell.type === 'Reserved'
                          ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                          : cell.type === 'Cleaning'
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : cell.type === 'Blocked' || cell.type === 'Maintenance'
                          ? 'bg-rose-50 text-rose-900 border-rose-200'
                          : 'bg-emerald-50/40 text-emerald-800 border-slate-100';
                      return (
                        <td key={d} className={`px-1.5 py-2 border-l text-center ${cls}`} title={cell.booking ? `${cell.booking.id} (${cell.booking.guestName})` : cell.label}>
                          <span className="truncate block font-medium">{cell.label}</span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Blocked Dates List */}
      {tenantBlocks.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Active Maintenance / Blocked Ranges</h2>
          <div className="divide-y divide-slate-100">
            {tenantBlocks.map((blk) => {
              const rm = rooms.find((r) => r.id === blk.roomId);
              return (
                <div key={blk.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-mono font-semibold">Room {rm?.roomNumber}</span>
                    <span className="text-slate-500 text-xs ml-3 tabular-nums">
                      {blk.startDate} → {blk.endDate} · {blk.reason}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBlockedDate(blk.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal open={blockModal} onClose={() => setBlockModal(false)} title="Block Room Dates">
        <form onSubmit={handleAddBlock} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Room</label>
            <select
              value={blockForm.roomId}
              onChange={(e) => setBlockForm({ ...blockForm, roomId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>Room {r.roomNumber}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={blockForm.startDate}
                onChange={(e) => setBlockForm({ ...blockForm, startDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={blockForm.endDate}
                onChange={(e) => setBlockForm({ ...blockForm, endDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <input
              type="text"
              required
              value={blockForm.reason}
              onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setBlockModal(false)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">
              Save Block
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
