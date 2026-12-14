import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal, ConfirmDialog } from '../../components/common/Modal';
import {
  TODAY,
  addDays,
  calculateNights,
  calculatePricingBreakdown,
  formatINR,
  getAvailableRoomsForCategory,
  getEffectiveNightlyRate,
} from '../../utils/hotelLogic';
import { isValidMobileNumber, sanitizeMobileNumber } from '../../utils/mobileNumber';

const BOOKING_STATUSES = [
  'Pending',
  'Confirmed',
  'Checked-in',
  'Checked-out',
  'Cancelled',
  'No-show',
];

const PAYMENT_STATUSES = ['Pending', 'Partially Paid', 'Paid', 'Refunded'];

export default function ReservationsPage() {
  const { tenant } = useOutletContext();
  const {
    state,
    createBooking,
    updateBooking,
    cancelBooking,
    showToast,
  } = useHotelSaaS();

  const tenantBookings = state.bookings.filter((b) => b.tenantId === tenant.id);
  const categories = state.roomCategories.filter((c) => c.tenantId === tenant.id);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [viewBooking, setViewBooking] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [newForm, setNewForm] = useState({
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    categoryId: categories[0]?.id || '',
    checkIn: TODAY,
    checkOut: addDays(TODAY, 2),
    adults: 2,
    children: 0,
    roomCount: 1,
    source: 'Walk-in',
    paymentMethod: 'Pay at Hotel',
    statusOverride: 'Confirmed',
    notes: '',
  });

  const statusCounts = useMemo(() => {
    const counts = { ALL: tenantBookings.length };
    BOOKING_STATUSES.forEach((s) => {
      counts[s] = tenantBookings.filter((b) => b.status === s).length;
    });
    return counts;
  }, [tenantBookings]);

  const filtered = useMemo(() => {
    return tenantBookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (paymentFilter !== 'ALL' && b.paymentStatus !== paymentFilter) return false;
      if (sourceFilter !== 'ALL' && b.source !== sourceFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !b.guestName.toLowerCase().includes(q) &&
          !b.id.toLowerCase().includes(q) &&
          !String(b.ticketNumber || '').toLowerCase().includes(q) &&
          !String(b.bookingNumber || '').toLowerCase().includes(q) &&
          !(b.roomNumbers || []).join(',').includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tenantBookings, statusFilter, paymentFilter, sourceFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const availableForCreate = useMemo(() => {
    if (!newForm.categoryId) return [];
    return getAvailableRoomsForCategory(
      state.rooms,
      state.bookings,
      state.blockedDates,
      tenant.id,
      newForm.categoryId,
      newForm.checkIn,
      newForm.checkOut
    );
  }, [
    state.rooms,
    state.bookings,
    state.blockedDates,
    tenant.id,
    newForm.categoryId,
    newForm.checkIn,
    newForm.checkOut,
  ]);

  const availableForEdit = useMemo(() => {
    if (!editForm) return [];
    const avail = getAvailableRoomsForCategory(
      state.rooms,
      state.bookings,
      state.blockedDates,
      tenant.id,
      editForm.categoryId,
      editForm.checkIn,
      editForm.checkOut,
      editForm.id
    );
    const currentAssigned = state.rooms.filter(
      (r) =>
        r.tenantId === tenant.id &&
        r.categoryId === editForm.categoryId &&
        (editForm.assignedRoomIds || []).includes(r.id)
    );
    const merged = [...currentAssigned];
    avail.forEach((rm) => {
      if (!merged.some((m) => m.id === rm.id)) merged.push(rm);
    });
    return merged;
  }, [editForm, state.rooms, state.bookings, state.blockedDates, tenant.id]);

  const editPreviewPricing = useMemo(() => {
    if (!editForm) return null;
    const cat = categories.find((c) => c.id === editForm.categoryId);
    if (!cat) return editForm.originalPricing;
    const nights = calculateNights(editForm.checkIn, editForm.checkOut);
    const rate =
      editForm.categoryId !== editForm.originalCategoryId
        ? getEffectiveNightlyRate({
            basePrice: cat.basePrice,
            rateRules: state.rateRules,
            tenantId: tenant.id,
            categoryId: cat.id,
            checkIn: editForm.checkIn,
          })
        : editForm.originalPricing.nightlyRate;
    const roomBreakdown = calculatePricingBreakdown({
      nightlyRate: rate,
      nights,
      roomCount: Math.max(1, (editForm.assignedRoomIds || []).length),
      extraServicesTotal: 0,
      mealPlanExtraPerNight: 0,
      discount: editForm.originalPricing.discount || 0,
      gstRateOverride: tenant.settings?.gstRate ?? editForm.originalPricing.gstRate,
    });
    const extrasBase = Number(editForm.extrasBaseTotal || 0);
    const extrasTax = Number(editForm.extrasTaxTotal || 0);
    const extrasGrand = Number(editForm.extrasTotal || extrasBase + extrasTax);
    return {
      ...roomBreakdown,
      extrasBaseTotal: extrasBase,
      extrasTaxTotal: extrasTax,
      extrasTotal: extrasGrand,
      gstAmount: Number((roomBreakdown.gstAmount + extrasTax).toFixed(2)),
      totalAmount: Number((roomBreakdown.totalAmount + extrasGrand).toFixed(2)),
    };
  }, [editForm, categories, state.rateRules, tenant.id, tenant.settings]);

  const openEditModal = (booking) => {
    const fallbackExtras =
      (booking.extraCharges || []).reduce((s, c) => s + Number(c.amount || 0), 0) +
      (booking.selectedServices || []).reduce((s, x) => s + Number(x.price || 0), 0);
    const extrasTotal = Number(booking.pricing?.extrasTotal ?? fallbackExtras);
    const extrasBaseTotal = Number(
      booking.pricing?.extrasBaseTotal ??
        (booking.extraCharges || []).reduce((s, c) => s + Number(c.baseAmount || 0), 0)
    );
    const extrasTaxTotal = Number(
      booking.pricing?.extrasTaxTotal ??
        (booking.extraCharges || []).reduce((s, c) => s + Number(c.taxAmount || 0), 0)
    );
    const resolvedCategoryId =
      booking.categoryId ||
      categories.find((c) => c.name === booking.categoryName)?.id ||
      categories[0]?.id ||
      '';
    setEditForm({
      id: booking.id,
      ticketNumber: booking.ticketNumber || booking.bookingNumber || booking.id,
      guestName: booking.guestName,
      guestEmail: booking.guestEmail,
      guestPhone: sanitizeMobileNumber(booking.guestPhone),
      categoryId: resolvedCategoryId,
      originalCategoryId: resolvedCategoryId,
      assignedRoomIds: booking.assignedRoomIds || [],
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      adults: booking.adults || 2,
      children: booking.children || 0,
      source: booking.source || 'Website',
      status: booking.status,
      originalStatus: booking.status,
      paymentStatus: booking.paymentStatus,
      paymentMethod:
        booking.paymentMethod && booking.paymentMethod !== 'Pending'
          ? booking.paymentMethod
          : 'Cash',
      paidAmount: booking.paidAmount || 0,
      notes: booking.notes || '',
      originalPricing: booking.pricing,
      extrasBaseTotal,
      extrasTaxTotal,
      extrasTotal,
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editForm) return;
    if (!isValidMobileNumber(editForm.guestPhone)) {
      showToast('Enter a guest mobile number with exactly 10 digits.', 'error');
      return;
    }
    if (editForm.checkOut <= editForm.checkIn) {
      showToast('Check-out date must be after check-in date.', 'error');
      return;
    }
    const res = await updateBooking(editForm.id, {
      guestName: editForm.guestName.trim(),
      guestEmail: editForm.guestEmail.trim(),
      guestPhone: editForm.guestPhone.trim(),
      categoryId: editForm.categoryId,
      assignedRoomIds: editForm.assignedRoomIds,
      checkIn: editForm.checkIn,
      checkOut: editForm.checkOut,
      adults: Number(editForm.adults),
      children: Number(editForm.children),
      source: editForm.source,
      ...(editForm.status !== editForm.originalStatus ? { status: editForm.status } : {}),
      paymentStatus: editForm.paymentStatus,
      paymentMethod: editForm.paymentMethod,
      paidAmount: Number(editForm.paidAmount || 0),
      notes: editForm.notes.trim(),
    });
    if (res?.ok !== false) {
      setEditForm(null);
    }
  };

  const handleQuickConfirm = (booking) => {
    updateBooking(booking.id, { status: 'Confirmed' });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!isValidMobileNumber(newForm.guestPhone)) {
      showToast('Enter a guest mobile number with exactly 10 digits.', 'error');
      return;
    }
    const res = await createBooking({
      tenantId: tenant.id,
      categoryId: newForm.categoryId,
      checkIn: newForm.checkIn,
      checkOut: newForm.checkOut,
      adults: Number(newForm.adults),
      children: Number(newForm.children),
      roomCount: Number(newForm.roomCount),
      guestDetails: {
        name: newForm.guestName,
        email: newForm.guestEmail,
        phone: newForm.guestPhone,
        specialRequests: newForm.notes,
      },
      paymentMethod: newForm.paymentMethod,
      source: newForm.source,
      statusOverride: newForm.statusOverride,
      notes: newForm.notes,
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setCreateOpen(false);
    setNewForm({ ...newForm, guestName: '', guestEmail: '', guestPhone: '', notes: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[#8A6A33]">
            Reservation Ledger
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917]">
            Reservations
          </h1>
          <p className="text-sm text-[#6B655C]">
            Confirm pending requests, edit stay details, reassign rooms, and update guest statuses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold tracking-wide rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Manual Booking
        </button>
      </div>

      {/* Quick Status Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-[#E6E0D4] rounded-xl p-1.5">
        {['ALL', ...BOOKING_STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === st
                ? 'bg-[#542B32] text-white'
                : 'text-[#57534E] hover:bg-[#F5F2EB] hover:text-[#1C1917]'
            }`}
          >
            {st === 'ALL' ? 'All Bookings' : st}{' '}
            <span
              className={`ml-1 font-mono tabular-nums text-[11px] ${
                statusFilter === st ? 'text-[#E7CFA0]' : 'text-[#8A8175]'
              }`}
            >
              ({statusCounts[st] || 0})
            </span>
          </button>
        ))}
      </div>

      {/* Search & Secondary Filters */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#9A9184] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by guest name, room number, or booking ID..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F4] border border-[#E6E0D4] rounded-lg focus:outline-none focus:border-[#542B32]"
          />
        </div>
        <select
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-[#FAF8F4] focus:outline-none focus:border-[#542B32]"
        >
          <option value="ALL">All Payment Statuses</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-[#E6E0D4] rounded-lg bg-[#FAF8F4] focus:outline-none focus:border-[#542B32]"
        >
          <option value="ALL">All Sources</option>
          {['Website', 'Walk-in', 'Phone', 'Admin'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Reservations Table */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] border-b border-[#E6E0D4] text-xs font-semibold text-[#6B655C]">
              <tr>
                <th className="text-left px-4 py-3.5">Booking ID</th>
                <th className="text-left px-4 py-3.5">Guest</th>
                <th className="text-left px-4 py-3.5">Suite &amp; Room</th>
                <th className="text-left px-4 py-3.5">Stay Dates</th>
                <th className="text-left px-4 py-3.5">Source</th>
                <th className="text-left px-4 py-3.5">Status</th>
                <th className="text-left px-4 py-3.5">Payment</th>
                <th className="text-right px-4 py-3.5">Total</th>
                <th className="text-right px-4 py-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-sm text-[#6B655C]">
                    No reservations match your current search or filter criteria.
                  </td>
                </tr>
              ) : (
                paginated.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FDFBF7] transition-colors">
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#542B32] whitespace-nowrap" title={b.bookingNumber || b.id}>
                      {b.ticketNumber || b.id}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#1C1917]">{b.guestName}</div>
                      <div className="text-xs text-[#6B655C] tabular-nums">{b.guestPhone}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-xs font-medium text-[#1C1917]">{b.categoryName}</div>
                      <div className="text-xs text-[#6B655C] tabular-nums">
                        Room {b.roomNumbers.join(', ')}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums text-[#44403C] whitespace-nowrap">
                      {b.checkIn} → {b.checkOut} ({b.nights}n)
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#57534E]">{b.source}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={b.paymentStatus} />
                      {b.paymentMethod && b.paymentMethod !== 'Pending' && (
                        <div className="text-[11px] text-[#6B655C] mt-0.5">{b.paymentMethod}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#1C1917]">
                      <div className="font-semibold">{formatINR(b.pricing.totalAmount)}</div>
                      {Number(b.pricing.extrasTotal || 0) > 0 && (
                        <div className="text-[10px] text-[#8A6A33]">
                          +Service {formatINR(b.pricing.extrasTotal)}
                        </div>
                      )}
                      {Number(b.balanceDue ?? Math.max(0, b.pricing.totalAmount - b.paidAmount)) > 0.01 && (
                        <div className="text-[10px] font-semibold text-amber-800">
                          Due {formatINR(b.balanceDue ?? Math.max(0, b.pricing.totalAmount - b.paidAmount))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {b.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => handleQuickConfirm(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#173F35] bg-[#EEF6F2] hover:bg-[#DCECE4] border border-[#C5DED2] rounded-md transition-colors cursor-pointer"
                            title="Confirm reservation"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confirm
                          </button>
                        )}
                        {b.status === 'Confirmed' && (
                          <button
                            type="button"
                            onClick={() => updateBooking(b.id, { status: 'Checked-in' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] bg-[#EDF3F8] hover:bg-[#DCE7F2] border border-[#C4D6E8] rounded-md transition-colors cursor-pointer"
                            title="Check in guest"
                          >
                            Check In
                          </button>
                        )}
                        {b.status === 'Checked-in' && (
                          <button
                            type="button"
                            onClick={() => updateBooking(b.id, { status: 'Checked-out' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#173F35] bg-[#EEF6F2] hover:bg-[#DCECE4] border border-[#C5DED2] rounded-md transition-colors cursor-pointer"
                            title="Check out guest"
                          >
                            Check Out
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#542B32] bg-[#FAF4EB] hover:bg-[#F3E8D7] border border-[#E5D6BC] rounded-md transition-colors cursor-pointer"
                          title="Edit reservation & status"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewBooking(b)}
                          className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7] rounded-md cursor-pointer"
                          aria-label="View reservation folio"
                          title="View folio details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {['Pending', 'Confirmed'].includes(b.status) && (
                          <button
                            type="button"
                            onClick={() => setCancelId(b.id)}
                            className="p-1.5 text-[#991B1B] hover:bg-red-50 rounded-md cursor-pointer"
                            aria-label="Cancel reservation"
                            title="Cancel reservation"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 bg-[#FAF8F4] border-t border-[#E6E0D4] flex items-center justify-between text-xs text-[#6B655C]">
          <span>
            Showing <strong className="text-[#1C1917] tabular-nums">{paginated.length}</strong> of{' '}
            <strong className="text-[#1C1917] tabular-nums">{filtered.length}</strong> reservations
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 bg-white border border-[#DED8CE] rounded-md disabled:opacity-40 cursor-pointer hover:bg-[#F5F2EB]"
            >
              Prev
            </button>
            <span className="tabular-nums font-medium text-[#1C1917]">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 bg-white border border-[#DED8CE] rounded-md disabled:opacity-40 cursor-pointer hover:bg-[#F5F2EB]"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create Manual Booking Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Manual Reservation"
        subtitle="Walk-in, telephone, or concierge booking"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Guest Name *</label>
              <input
                type="text"
                required
                value={newForm.guestName}
                onChange={(e) => setNewForm({ ...newForm, guestName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Email *</label>
              <input
                type="email"
                required
                value={newForm.guestEmail}
                onChange={(e) => setNewForm({ ...newForm, guestEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Phone *</label>
              <input
                type="tel"
                required
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                title="Enter exactly 10 digits"
                value={newForm.guestPhone}
                onChange={(e) => setNewForm({ ...newForm, guestPhone: sanitizeMobileNumber(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Booking Source</label>
              <select
                value={newForm.source}
                onChange={(e) => setNewForm({ ...newForm, source: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                <option value="Walk-in">Walk-in</option>
                <option value="Phone">Phone</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Room Category *</label>
              <select
                value={newForm.categoryId}
                onChange={(e) => setNewForm({ ...newForm, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatINR(c.basePrice)}/n)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Initial Status</label>
              <select
                value={newForm.statusOverride}
                onChange={(e) => setNewForm({ ...newForm, statusOverride: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
              >
                <option value="Confirmed">Confirmed</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Check-in</label>
              <input
                type="date"
                min={TODAY}
                value={newForm.checkIn}
                onChange={(e) => {
                  const v = e.target.value;
                  setNewForm({
                    ...newForm,
                    checkIn: v,
                    checkOut: newForm.checkOut <= v ? addDays(v, 1) : newForm.checkOut,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Check-out</label>
              <input
                type="date"
                min={addDays(newForm.checkIn, 1)}
                value={newForm.checkOut}
                onChange={(e) => setNewForm({ ...newForm, checkOut: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="p-3 bg-[#FAF8F4] border border-[#E6E0D4] rounded-lg text-xs text-[#57534E]">
            {availableForCreate.length > 0 ? (
              <>
                Available rooms in category for selected dates:{' '}
                <strong className="text-[#173F35] tabular-nums">{availableForCreate.length}</strong>
              </>
            ) : (
              <span className="font-semibold text-red-700">
                Rooms Full: No rooms available in this category for {newForm.checkIn} to {newForm.checkOut}.
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Special Requests / Notes</label>
            <input
              type="text"
              value={newForm.notes}
              onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-[#DED8CE] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={availableForCreate.length < Number(newForm.roomCount || 1)}
              className="px-5 py-2 text-xs font-semibold bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg cursor-pointer disabled:opacity-45"
            >
              {availableForCreate.length < Number(newForm.roomCount || 1)
                ? 'Rooms Full'
                : 'Create Reservation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Full Edit Reservation & Status Modal */}
      <Modal
        open={Boolean(editForm)}
        onClose={() => setEditForm(null)}
        title={`Edit Reservation · ${editForm?.ticketNumber || editForm?.id || ''}`}
        subtitle="Modify booking status, payment status, room assignment, dates, or guest notes"
        size="lg"
      >
        {editForm && (
          <form onSubmit={handleSaveEdit} className="space-y-5">
            {/* One-Click Status Actions */}
            <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E0D4] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#542B32]">Quick Status Transitions</span>
                <StatusBadge status={editForm.status} />
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Confirm Booking', status: 'Confirmed', cls: 'bg-[#EEF6F2] text-[#173F35] border-[#C5DED2]' },
                  { label: 'Mark Checked-in', status: 'Checked-in', cls: 'bg-[#EDF3F8] text-[#1E3A5F] border-[#C4D6E8]' },
                  { label: 'Mark Checked-out', status: 'Checked-out', cls: 'bg-[#F3F1EC] text-[#44403C] border-[#DED8CE]' },
                  { label: 'Set Pending', status: 'Pending', cls: 'bg-[#FCF6E8] text-[#854D0E] border-[#EAD6A4]' },
                  { label: 'Mark No-show', status: 'No-show', cls: 'bg-[#FAF0F2] text-[#7F1D1D] border-[#E8C5CA]' },
                  { label: 'Cancel', status: 'Cancelled', cls: 'bg-[#FBF0F0] text-[#881337] border-[#ECC8CE]' },
                ].map((act) => (
                  <button
                    key={act.status}
                    type="button"
                    onClick={() => setEditForm({ ...editForm, status: act.status })}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-all cursor-pointer ${
                      editForm.status === act.status
                        ? 'ring-2 ring-[#542B32] ' + act.cls
                        : act.cls + ' opacity-85 hover:opacity-100'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Booking Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  {BOOKING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Payment Status</label>
                <select
                  value={editForm.paymentStatus}
                  onChange={(e) => {
                    const nextPay = e.target.value;
                    setEditForm({
                      ...editForm,
                      paymentStatus: nextPay,
                      paidAmount:
                        nextPay === 'Paid' && editPreviewPricing
                          ? editPreviewPricing.totalAmount
                          : nextPay === 'Pending'
                          ? 0
                          : editForm.paidAmount,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Paid Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editForm.paidAmount}
                  onChange={(e) => setEditForm({ ...editForm, paidAmount: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Payment Method</label>
                <select
                  value={editForm.paymentMethod || 'Cash'}
                  onChange={(e) => setEditForm({ ...editForm, paymentMethod: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  {['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Net Banking', 'Pay at Hotel'].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Guest Name</label>
                <input
                  type="text"
                  required
                  value={editForm.guestName}
                  onChange={(e) => setEditForm({ ...editForm, guestName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Guest Phone</label>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  title="Enter exactly 10 digits"
                  value={editForm.guestPhone}
                  onChange={(e) => setEditForm({ ...editForm, guestPhone: sanitizeMobileNumber(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Source</label>
                <select
                  value={editForm.source}
                  onChange={(e) => setEditForm({ ...editForm, source: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  {['Website', 'Walk-in', 'Phone', 'Admin'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Check-in Date</label>
                <input
                  type="date"
                  value={editForm.checkIn}
                  onChange={(e) => {
                    const v = e.target.value;
                    setEditForm({
                      ...editForm,
                      checkIn: v,
                      checkOut: editForm.checkOut <= v ? addDays(v, 1) : editForm.checkOut,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Check-out Date</label>
                <input
                  type="date"
                  min={addDays(editForm.checkIn, 1)}
                  value={editForm.checkOut}
                  onChange={(e) => setEditForm({ ...editForm, checkOut: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Suite Category</label>
                <select
                  value={editForm.categoryId}
                  onChange={(e) => {
                    const nextCatId = e.target.value;
                    const firstRoom = state.rooms.find(
                      (r) => r.tenantId === tenant.id && r.categoryId === nextCatId && !r.archived
                    );
                    setEditForm({
                      ...editForm,
                      categoryId: nextCatId,
                      assignedRoomIds: firstRoom ? [firstRoom.id] : [],
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({formatINR(c.basePrice)}/n)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Assigned Room</label>
                <select
                  value={editForm.assignedRoomIds?.[0] || ''}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      assignedRoomIds: e.target.value ? [e.target.value] : [],
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg bg-white"
                >
                  {availableForEdit.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.roomNumber} · {r.floor} ({r.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Adults</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={editForm.adults}
                  onChange={(e) => setEditForm({ ...editForm, adults: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Children</label>
                <input
                  type="number"
                  min={0}
                  max={4}
                  value={editForm.children}
                  onChange={(e) => setEditForm({ ...editForm, children: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Concierge &amp; Reservation Notes
              </label>
              <textarea
                rows={2}
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DED8CE] rounded-lg"
              />
            </div>

            {editPreviewPricing && (
              <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6E0D4] flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <span className="text-[#6B655C]">Updated Folio ({editPreviewPricing.nights} nights · incl. {editPreviewPricing.gstRate}% GST):</span>
                  <div className="font-mono text-base font-bold text-[#1C1917] tabular-nums mt-0.5">
                    {formatINR(editPreviewPricing.totalAmount)}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[#6B655C]">Balance Due:</span>
                  <div className="font-mono text-base font-bold text-[#542B32] tabular-nums mt-0.5">
                    {formatINR(Math.max(0, editPreviewPricing.totalAmount - Number(editForm.paidAmount || 0)))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E6E0D4]">
              <button
                type="button"
                onClick={() => setEditForm(null)}
                className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#DED8CE] rounded-lg cursor-pointer"
              >
                Discard
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg cursor-pointer"
              >
                Save Reservation Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* View Folio Modal */}
      <Modal
        open={Boolean(viewBooking)}
        onClose={() => setViewBooking(null)}
        title={`Reservation Folio · ${viewBooking?.ticketNumber || viewBooking?.id || ''}`}
      >
        {viewBooking && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 bg-[#FAF8F4] p-4 rounded-xl border border-[#E6E0D4]">
              <div>
                <span className="text-xs text-[#6B655C] block">Guest</span>
                <strong className="text-[#1C1917]">{viewBooking.guestName}</strong>
              </div>
              <div>
                <span className="text-xs text-[#6B655C] block">Phone</span>
                <span className="tabular-nums">{viewBooking.guestPhone}</span>
              </div>
              <div>
                <span className="text-xs text-[#6B655C] block">Suite</span>
                <span>{viewBooking.categoryName}</span>
              </div>
              <div>
                <span className="text-xs text-[#6B655C] block">Room(s)</span>
                <span className="tabular-nums">{viewBooking.roomNumbers.join(', ')}</span>
              </div>
              <div>
                <span className="text-xs text-[#6B655C] block">Check-in</span>
                <span className="tabular-nums">{viewBooking.checkIn}</span>
              </div>
              <div>
                <span className="text-xs text-[#6B655C] block">Check-out</span>
                <span className="tabular-nums">{viewBooking.checkOut}</span>
              </div>
              <div>
                <span className="text-xs text-[#6B655C] block">Payment Method</span>
                <span>{viewBooking.paymentMethod || 'Pending'}</span>
              </div>
              <div>
                <span className="text-xs text-[#6B655C] block">Ticket Number</span>
                <span className="font-mono font-semibold text-[#542B32]">{viewBooking.ticketNumber || viewBooking.id}</span>
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-[#6B655C]">Current Status</span>
              <div className="flex items-center gap-2">
                <StatusBadge status={viewBooking.status} />
                <StatusBadge status={viewBooking.paymentStatus} />
              </div>
            </div>

            {viewBooking.notes && (
              <div className="p-3 bg-[#FAF8F4] border border-[#E6E0D4] rounded-lg text-xs text-[#57534E]">
                Notes: {viewBooking.notes}
              </div>
            )}

            <div className="space-y-1.5 border-t border-[#E6E0D4] pt-3">
              <div className="flex justify-between text-xs">
                <span className="text-[#6B655C]">Room Stay ({viewBooking.nights}n incl. GST)</span>
                <span className="font-mono tabular-nums">
                  {formatINR(
                    viewBooking.pricing.roomTotalAmount ??
                      Math.max(0, viewBooking.pricing.totalAmount - Number(viewBooking.pricing.extrasTotal || 0))
                  )}
                </span>
              </div>
              {Array.isArray(viewBooking.extraCharges) && viewBooking.extraCharges.length > 0 && (
                <div className="space-y-1 py-1.5 border-y border-dashed border-[#E6E0D4]">
                  <div className="text-[11px] uppercase tracking-wider text-[#8A6A33] font-semibold">
                    Room Service &amp; Folio Charges
                  </div>
                  {viewBooking.extraCharges.map((ch) => (
                    <div key={ch.id || ch.referenceId || ch.description} className="flex justify-between text-xs gap-3">
                      <span className="text-[#44403C] truncate">{ch.description}</span>
                      <span className="font-mono tabular-nums shrink-0">{formatINR(ch.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6B655C]">Total Final Bill (incl. GST)</span>
                <strong className="font-mono tabular-nums">
                  {formatINR(viewBooking.pricing.totalAmount)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B655C]">Paid Amount</span>
                <span className="font-mono tabular-nums text-[#173F35]">
                  {formatINR(viewBooking.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Pending Balance Due</span>
                <span className="font-mono tabular-nums text-[#542B32]">
                  {formatINR(viewBooking.balanceDue ?? Math.max(0, viewBooking.pricing.totalAmount - viewBooking.paidAmount))}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const current = viewBooking;
                  setViewBooking(null);
                  openEditModal(current);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Status &amp; Details
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelId)}
        onClose={() => setCancelId(null)}
        onConfirm={() => cancelBooking(cancelId, 'Cancelled by Hotel Admin')}
        title="Cancel Reservation?"
        message="This will release reserved rooms and mark any paid amount as refunded."
        confirmLabel="Cancel Reservation"
      />
    </div>
  );
}
