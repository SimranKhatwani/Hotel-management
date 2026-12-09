import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal, ConfirmDialog } from '../../components/common/Modal';
import { formatINR } from '../../utils/hotelLogic';

const ROOM_STATUSES = [
  'Available',
  'Occupied',
  'Reserved',
  'Cleaning',
  'Under Maintenance',
  'Out of Service',
];

const MANUAL_ROOM_STATUSES = [
  'Available',
  'Cleaning',
  'Under Maintenance',
  'Out of Service',
];

export default function RoomsPage() {
  const { tenant, plan } = useOutletContext();
  const { state, saveRoom, deleteRoom, updateRoomStatus } = useHotelSaaS();

  const categories = state.roomCategories.filter((c) => c.tenantId === tenant.id);
  const rooms = state.rooms.filter((r) => r.tenantId === tenant.id && !r.archived);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const [form, setForm] = useState({
    id: null,
    roomNumber: '',
    floor: 'Floor 1',
    categoryId: categories[0]?.id || '',
    status: 'Available',
    priceOverride: '',
    notes: '',
  });

  const filtered = useMemo(() => {
    return rooms.filter((r) => {
      if (catFilter !== 'ALL' && r.categoryId !== catFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (search && !r.roomNumber.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [rooms, catFilter, statusFilter, search]);

  const openAdd = () => {
    setForm({
      id: null,
      roomNumber: '',
      floor: 'Floor 1',
      categoryId: categories[0]?.id || '',
      status: 'Available',
      priceOverride: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (r) => {
    setForm({
      id: r.id,
      roomNumber: r.roomNumber,
      floor: r.floor,
      categoryId: r.categoryId,
      status: r.status,
      priceOverride: r.priceOverride || '',
      notes: r.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === form.categoryId);
    const res = await saveRoom(tenant.id, {
      id: form.id,
      roomNumber: form.roomNumber.trim(),
      floor: form.floor.trim(),
      categoryId: form.categoryId,
      status: form.status,
      priceOverride: form.priceOverride ? Number(form.priceOverride) : null,
      amenities: cat?.amenities || [],
      notes: form.notes.trim(),
    });
    if (res.ok) setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Suite &amp; Chamber Keys
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Rooms Inventory
          </h1>
          <p className="text-sm text-[#57534E] mt-1 tabular-nums">
            {rooms.length} of {plan?.roomLimit || '∞'} rooms used on {plan?.name} plan.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Room
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl p-4 flex flex-wrap items-center gap-3 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-[#8A6A33] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search room number..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F4] border border-[#E6E0D4] rounded-lg"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-[#FAF8F4]"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-[#FAF8F4]"
        >
          <option value="ALL">All Statuses</option>
          {ROOM_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Room Cards / Table */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold">Room</th>
                <th className="text-left px-5 py-3.5 font-semibold">Floor</th>
                <th className="text-left px-5 py-3.5 font-semibold">Category</th>
                <th className="text-left px-5 py-3.5 font-semibold">Tariff</th>
                <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                <th className="text-left px-5 py-3.5 font-semibold">Quick Status</th>
                <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE1]">
              {filtered.map((r) => {
                const cat = categories.find((c) => c.id === r.categoryId);
                return (
                  <tr key={r.id} className="hover:bg-[#FAF8F4]/70">
                    <td className="px-5 py-3 font-mono font-semibold text-slate-900">{r.roomNumber}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{r.floor}</td>
                    <td className="px-5 py-3 font-medium">{cat?.name || '—'}</td>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums">
                      {formatINR(r.priceOverride || cat?.basePrice || 0)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={r.status} />
                      {r.isAvailableToday && r.status === 'Reserved' && (
                        <div className="text-[10px] font-medium text-emerald-700 mt-0.5">
                          Available today · Upcoming booking
                        </div>
                      )}
                      {(r.activeBookings || []).slice(0, 2).map((ab) => (
                        <div key={ab.bookingId || ab.bookingNumber} className="text-[10px] text-[#78716C] mt-0.5 tabular-nums">
                          {ab.bookingNumber}: {String(ab.checkIn).slice(0, 10)} → {String(ab.checkOut).slice(0, 10)}
                        </div>
                      ))}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={r.status}
                        onChange={(e) => updateRoomStatus(r.id, e.target.value)}
                        className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                      >
                        {Array.from(new Set([r.status, ...MANUAL_ROOM_STATUSES])).map((s) => (
                          <option key={s} value={s} disabled={s === 'Available' && r.status === 'Reserved'}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                        aria-label="Edit room"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(r.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        aria-label="Delete room"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Room' : 'Add Room'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Room Number *</label>
              <input
                type="text"
                required
                value={form.roomNumber}
                onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                placeholder="e.g., 501"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Floor</label>
              <input
                type="text"
                value={form.floor}
                onChange={(e) => setForm({ ...form, floor: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {form.id ? 'Room Status' : 'Initial Status'}
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {Array.from(new Set([...(form.id ? [form.status] : []), ...MANUAL_ROOM_STATUSES])).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Custom Rate Override (INR, optional)</label>
            <input
              type="number"
              value={form.priceOverride}
              onChange={(e) => setForm({ ...form, priceOverride: e.target.value })}
              placeholder="Leave blank to use category base tariff"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">
              Save Room
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteRoom(deleteId)}
        title="Delete Room?"
        message="Rooms linked to active or upcoming reservations cannot be deleted."
        confirmLabel="Delete Room"
      />
    </div>
  );
}
