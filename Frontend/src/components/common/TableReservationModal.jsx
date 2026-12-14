import React, { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Users, Utensils } from 'lucide-react';
import { Modal } from './Modal';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { TODAY } from '../../utils/hotelLogic';
import { sanitizeMobileNumber } from '../../utils/mobileNumber';

const TIME_SLOTS = [
  '08:30 AM (Breakfast)',
  '12:30 PM (Lunch)',
  '04:30 PM (High Tea)',
  '07:00 PM (Early Dinner)',
  '08:30 PM (Prime Dinner)',
  '09:30 PM (Late Dinner)',
];

const SEATING_OPTIONS = [
  'Courtyard Seating',
  'Garden Verandah',
  'Private Maharaja Salon',
  'Poolside Sunset Deck',
];

const DINING_SECTIONS = [
  { value: 'DINING', label: 'Dining' },
  { value: 'HIGH_TEA', label: 'High Tea' },
  { value: 'POOLSIDE_DINING', label: 'Poolside Dining' },
];

export default function TableReservationModal({
  open,
  onClose,
  hotel,
  venue,
  defaultSection = 'DINING',
}) {
  const { auth, createTableReservation } = useHotelSaaS();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(null);
  const [form, setForm] = useState({
    section: defaultSection || 'DINING',
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    reservationDate: TODAY,
    timeSlot: TIME_SLOTS[3],
    partySize: 2,
    seatingPreference: SEATING_OPTIONS[0],
    specialRequests: '',
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmed(null);
    setForm((prev) => ({
      ...prev,
      section: venue?.section || defaultSection || 'DINING',
      guestName: auth.customerUser?.name || '',
      guestEmail: auth.customerUser?.email || '',
      guestPhone: sanitizeMobileNumber(auth.customerUser?.phone || ''),
      reservationDate: prev.reservationDate || TODAY,
      seatingPreference:
        venue?.facilities?.[0] || SEATING_OPTIONS[0],
    }));
  }, [open, venue?._id, defaultSection, auth.customerUser]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanPhone = sanitizeMobileNumber(form.guestPhone);
    if (!/^\d{10}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!hotel?.id) {
      setError('Hotel details are still loading. Please try again.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await createTableReservation(hotel.id, {
        diningContentId: venue?._id || undefined,
        section: form.section,
        venueTitle:
          venue?.title ||
          `${hotel?.name || 'Hotel'} · ${
            DINING_SECTIONS.find((s) => s.value === form.section)?.label || 'Dining'
          }`,
        venueLocation: venue?.location || '',
        guestName: form.guestName.trim(),
        guestEmail: form.guestEmail.trim(),
        guestPhone: cleanPhone,
        reservationDate: form.reservationDate,
        timeSlot: form.timeSlot,
        partySize: Number(form.partySize || 2),
        seatingPreference: form.seatingPreference,
        specialRequests: form.specialRequests.trim(),
      });
      if (!res.ok) {
        setError(res.error || 'Could not submit table reservation.');
        return;
      }
      setConfirmed(res.reservation);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={confirmed ? 'Table Request Submitted' : `Reserve a Table`}
      subtitle={
        venue?.title
          ? `${venue.title}${venue.location ? ` · ${venue.location}` : ''}`
          : hotel?.name || ''
      }
      size="lg"
    >
      {confirmed ? (
        <div className="space-y-5 py-2">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>Request Sent to Restaurant Concierge</span>
            </div>
            <p className="text-xs text-emerald-900/80 leading-relaxed">
              Your table reservation reference is{' '}
              <span className="font-mono font-bold">{confirmed.reservationNumber}</span>. Current status:{' '}
              <strong>Pending Approval</strong>. Once approved or updated by the restaurant desk, you will
              receive a live notification in your Guest Portal &amp; App.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs bg-[#FBF9F5] border border-[#E6DEC8] rounded-xl p-4">
            <div>
              <div className="text-[#78716C]">Section &amp; Venue</div>
              <div className="font-semibold text-[#1C1917]">
                {(confirmed.section || form.section).replaceAll('_', ' ')} · {confirmed.venueTitle}
              </div>
              {confirmed.tableNumber && (
                <div className="text-[11px] text-[#8A6A33]">Table {confirmed.tableNumber}</div>
              )}
            </div>
            <div>
              <div className="text-[#78716C]">Guests</div>
              <div className="font-semibold text-[#1C1917]">{confirmed.partySize} Guest(s)</div>
            </div>
            <div>
              <div className="text-[#78716C]">Date</div>
              <div className="font-semibold text-[#1C1917]">{confirmed.reservationDate}</div>
            </div>
            <div>
              <div className="text-[#78716C]">Time Slot</div>
              <div className="font-semibold text-[#1C1917]">{confirmed.timeSlot}</div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] mb-1">
              <Utensils className="w-3.5 h-3.5 text-[#8A6A33]" /> Dining Section *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {DINING_SECTIONS.map((sec) => (
                <button
                  key={sec.value}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, section: sec.value }))}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                    form.section === sec.value
                      ? 'bg-[#542B32] text-white border-[#542B32]'
                      : 'bg-[#FBF9F5] text-[#57534E] border-[#E6DEC8]'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] mb-1">
                <CalendarDays className="w-3.5 h-3.5 text-[#8A6A33]" /> Date *
              </label>
              <input
                type="date"
                required
                min={TODAY}
                value={form.reservationDate}
                onChange={(e) => setForm({ ...form, reservationDate: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] mb-1">
                <Clock className="w-3.5 h-3.5 text-[#8A6A33]" /> Time Slot *
              </label>
              <select
                value={form.timeSlot}
                onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] mb-1">
                <Users className="w-3.5 h-3.5 text-[#8A6A33]" /> Guests *
              </label>
              <input
                type="number"
                required
                min={1}
                max={30}
                value={form.partySize}
                onChange={(e) => setForm({ ...form, partySize: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] mb-1">
                <Utensils className="w-3.5 h-3.5 text-[#8A6A33]" /> Seating Preference
              </label>
              <select
                value={form.seatingPreference}
                onChange={(e) => setForm({ ...form, seatingPreference: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              >
                {Array.from(
                  new Set([
                    ...(venue?.facilities || []),
                    ...SEATING_OPTIONS,
                  ])
                ).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="Enter guest name"
                value={form.guestName}
                onChange={(e) => setForm({ ...form, guestName: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                Mobile Number * (10 digits)
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="e.g. 9876543210"
                value={form.guestPhone}
                onChange={(e) =>
                  setForm({ ...form, guestPhone: sanitizeMobileNumber(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                Email Address (for updates)
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={form.guestEmail}
                onChange={(e) => setForm({ ...form, guestEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C1917] mb-1">
              Dietary Notes / Celebration Details
            </label>
            <textarea
              rows={2}
              placeholder="Jain meal, anniversary table, window preference..."
              value={form.specialRequests}
              onChange={(e) => setForm({ ...form, specialRequests: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold border border-[#E6DEC8] rounded-lg hover:bg-[#FBF9F5] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Confirm Table Request'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
