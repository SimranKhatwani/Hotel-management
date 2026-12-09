import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Users, Search, BedDouble } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { TODAY, addDays, formatINR } from '../../utils/hotelLogic';

export default function BookingSearchBar({ initialHotelId = 'ALL', compact = false }) {
  const navigate = useNavigate();
  const { state, bookingDraft, setBookingDraft } = useHotelSaaS();
  const activeHotels = state.hotels.filter((h) => h.status === 'Active');
  const primaryHotel = activeHotels.find((h) => h.id === initialHotelId) || activeHotels[0];
  const categories = state.roomCategories.filter((c) => c.tenantId === primaryHotel?.id);

  const [selectedCategory, setSelectedCategory] = useState(
    bookingDraft.categoryId && categories.some((c) => c.id === bookingDraft.categoryId)
      ? bookingDraft.categoryId
      : 'ALL'
  );
  const [checkIn, setCheckIn] = useState(bookingDraft.checkIn || addDays(TODAY, 1));
  const [checkOut, setCheckOut] = useState(bookingDraft.checkOut || addDays(TODAY, 3));
  const [adults, setAdults] = useState(bookingDraft.adults || 2);
  const [children, setChildren] = useState(bookingDraft.children || 0);
  const [roomCount, setRoomCount] = useState(bookingDraft.roomCount || 1);

  const handleSubmit = (e) => {
    e.preventDefault();
    const safeCheckOut = checkOut <= checkIn ? addDays(checkIn, 1) : checkOut;
    const catId = selectedCategory === 'ALL' ? categories[0]?.id || '' : selectedCategory;

    setBookingDraft((prev) => ({
      ...prev,
      hotelId: primaryHotel?.id || '',
      categoryId: catId,
      checkIn,
      checkOut: safeCheckOut,
      adults: Number(adults),
      children: Number(children),
      roomCount: Number(roomCount),
    }));

    const hotelQuery = primaryHotel?.id ? `&hotelId=${primaryHotel.id}` : '';
    if (selectedCategory !== 'ALL' && primaryHotel) {
      navigate(
        `/rooms/${primaryHotel.slug}/${selectedCategory}?checkIn=${checkIn}&checkOut=${safeCheckOut}&adults=${adults}&children=${children}&rooms=${roomCount}`
      );
    } else {
      navigate(
        `/hotels?checkIn=${checkIn}&checkOut=${safeCheckOut}&adults=${adults}&children=${children}&rooms=${roomCount}${hotelQuery}`
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-[#FCFBF8]/95 backdrop-blur-md border border-[#E5DEC9] shadow-2xl rounded-xl ${
        compact ? 'p-4' : 'p-5 lg:p-6'
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-semibold tracking-wide text-[#542B32] mb-1.5">
            Suite &amp; Chamber Tier
          </label>
          <div className="relative">
            <BedDouble className="w-4 h-4 text-[#B6914F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#E5DEC9] rounded-lg text-[#262522] focus:outline-none focus:border-[#542B32]"
            >
              <option value="ALL">All Palace Suites &amp; Rooms</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {formatINR(c.basePrice)}/n
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lg:col-span-2">
          <label className="block text-[11px] font-semibold tracking-wide text-[#542B32] mb-1.5">
            Check-in
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-[#B6914F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              min={TODAY}
              value={checkIn}
              onChange={(e) => {
                const nextIn = e.target.value;
                setCheckIn(nextIn);
                if (checkOut <= nextIn) setCheckOut(addDays(nextIn, 1));
              }}
              className="w-full pl-9 pr-2 py-2.5 text-sm bg-white border border-[#E5DEC9] rounded-lg text-[#262522] tabular-nums focus:outline-none focus:border-[#542B32]"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label className="block text-[11px] font-semibold tracking-wide text-[#542B32] mb-1.5">
            Check-out
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-[#B6914F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              min={addDays(checkIn, 1)}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full pl-9 pr-2 py-2.5 text-sm bg-white border border-[#E5DEC9] rounded-lg text-[#262522] tabular-nums focus:outline-none focus:border-[#542B32]"
            />
          </div>
        </div>

        <div className="lg:col-span-3 grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] font-semibold tracking-wide text-[#542B32] mb-1.5">
              Adults
            </label>
            <select
              value={adults}
              onChange={(e) => setAdults(Number(e.target.value))}
              className="w-full px-2.5 py-2.5 text-sm bg-white border border-[#E5DEC9] rounded-lg text-[#262522] tabular-nums focus:outline-none focus:border-[#542B32]"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-wide text-[#542B32] mb-1.5">
              Children
            </label>
            <select
              value={children}
              onChange={(e) => setChildren(Number(e.target.value))}
              className="w-full px-2.5 py-2.5 text-sm bg-white border border-[#E5DEC9] rounded-lg text-[#262522] tabular-nums focus:outline-none focus:border-[#542B32]"
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-wide text-[#542B32] mb-1.5">
              Rooms
            </label>
            <div className="relative">
              <Users className="w-3.5 h-3.5 text-[#B6914F] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none hidden sm:block" />
              <select
                value={roomCount}
                onChange={(e) => setRoomCount(Number(e.target.value))}
                className="w-full sm:pl-7 px-2 py-2.5 text-sm bg-white border border-[#E5DEC9] rounded-lg text-[#262522] tabular-nums focus:outline-none focus:border-[#542B32]"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            <Search className="w-4 h-4" />
            Check Availability
          </button>
        </div>
      </div>
    </form>
  );
}
