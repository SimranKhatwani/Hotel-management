import React, { useEffect, useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Archive, RefreshCw } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { Modal } from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { formatINR } from '../../utils/hotelLogic';
import { isValidMobileNumber, sanitizeMobileNumber } from '../../utils/mobileNumber';

export default function GuestsPage() {
  const { tenant } = useOutletContext();
  const { state, saveGuest, archiveGuest, reloadAdminWorkspace } = useHotelSaaS();

  useEffect(() => {
    reloadAdminWorkspace();
  }, [reloadAdminWorkspace]);

  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [viewGuest, setViewGuest] = useState(null);

  const [form, setForm] = useState({
    id: null,
    name: '',
    email: '',
    phone: '',
    city: '',
    idType: 'Passport',
    idNumber: '',
    vip: false,
    preferences: '',
    specialRequests: '',
  });

  const tenantGuests = state.guests.filter((g) => g.tenantId === tenant.id);
  const filtered = useMemo(() => {
    return tenantGuests.filter((g) => {
      if (!showArchived && g.archived) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !(g.name || '').toLowerCase().includes(q) &&
          !(g.email || '').toLowerCase().includes(q) &&
          !(g.phone || '').includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tenantGuests, search, showArchived]);

  const getGuestStats = (guestId) => {
    const bookings = state.bookings.filter(
      (b) => b.tenantId === tenant.id && b.guestId === guestId && b.status !== 'Cancelled'
    );
    const totalSpend = bookings.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
    return { count: bookings.length, totalSpend, bookings };
  };

  const openAdd = () => {
    setForm({
      id: null,
      name: '',
      email: '',
      phone: '',
      city: '',
      idType: 'Passport',
      idNumber: '',
      vip: false,
      preferences: '',
      specialRequests: '',
    });
    setModalOpen(true);
  };

  const openEdit = (g) => {
    setForm({ ...g, phone: sanitizeMobileNumber(g.phone) });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!isValidMobileNumber(form.phone)) return;
    saveGuest(tenant.id, form);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Patron Directory
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Guests &amp; CRM
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Track guest profiles, VIP preferences, identity records, and lifetime spending.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => reloadAdminWorkspace()}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white border border-[#E6E0D4] text-[#44403C] hover:bg-[#FAF8F4] text-xs font-semibold rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Guest
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#8A6A33] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F4] border border-[#E6E0D4] rounded-lg"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#57534E] cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="accent-[#542B32]"
          />
          Show Archived Guests
        </label>
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
              <tr>
                <th className="text-left px-5 py-3.5 font-semibold">Guest</th>
                <th className="text-left px-5 py-3.5 font-semibold">Contact</th>
                <th className="text-left px-5 py-3.5 font-semibold">City &amp; ID</th>
                <th className="text-left px-5 py-3.5 font-semibold">Tier</th>
                <th className="text-right px-5 py-3.5 font-semibold">Stays</th>
                <th className="text-right px-5 py-3.5 font-semibold">Lifetime Spend</th>
                <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE1]">
              {filtered.map((g) => {
                const stats = getGuestStats(g.id);
                return (
                  <tr key={g.id} className={g.archived ? 'opacity-50' : ''}>
                    <td className="px-5 py-3 font-medium text-slate-900">{g.name}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      <div>{g.email}</div>
                      <div>{g.phone}</div>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      <div>{g.city}</div>
                      <div className="font-mono">{g.idType}: {g.idNumber}</div>
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold">
                      {g.vip ? <span className="text-amber-700">VIP Patron</span> : <span className="text-slate-500">Standard</span>}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{stats.count}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatINR(stats.totalSpend)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      <button type="button" onClick={() => setViewGuest(g)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => openEdit(g)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => archiveGuest(g.id)} className="p-1.5 text-amber-700 hover:bg-amber-50 rounded cursor-pointer" title="Archive / Restore">
                        <Archive className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Guest' : 'Add Guest'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
              <input type="tel" required inputMode="numeric" pattern="[0-9]{10}" maxLength={10} title="Enter exactly 10 digits" value={form.phone} onChange={(e) => setForm({ ...form, phone: sanitizeMobileNumber(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ID Type</label>
              <select value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg">
                <option>Passport</option>
                <option>Aadhaar</option>
                <option>Driving License</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ID Number</label>
              <input type="text" value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Preferences</label>
            <input type="text" value={form.preferences} onChange={(e) => setForm({ ...form, preferences: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.vip} onChange={(e) => setForm({ ...form, vip: e.target.checked })} />
            <span>Mark as VIP Patron</span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save Guest</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewGuest)} onClose={() => setViewGuest(null)} title={viewGuest?.name || ''} subtitle={viewGuest?.email} size="lg">
        {viewGuest && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div><span className="text-xs text-slate-500 block">Phone</span><span>{viewGuest.phone}</span></div>
              <div><span className="text-xs text-slate-500 block">Identity</span><span>{viewGuest.idType} · {viewGuest.idNumber}</span></div>
              <div className="col-span-2"><span className="text-xs text-slate-500 block">Preferences</span><span>{viewGuest.preferences || 'None logged'}</span></div>
            </div>
            <h4 className="font-semibold text-slate-900">Stay History</h4>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {getGuestStats(viewGuest.id).bookings.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">No bookings recorded yet.</div>
              ) : (
                getGuestStats(viewGuest.id).bookings.map((b) => (
                  <div key={b.id} className="p-3 flex items-center justify-between">
                    <div>
                      <div className="font-mono text-xs font-semibold">{b.id} · {b.categoryName}</div>
                      <div className="text-xs text-slate-500">{b.checkIn} → {b.checkOut}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={b.status} />
                      <span className="font-mono text-xs font-semibold tabular-nums">{formatINR(b.pricing.totalAmount)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
