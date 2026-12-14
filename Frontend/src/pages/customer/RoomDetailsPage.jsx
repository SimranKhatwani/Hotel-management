import React, { useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { BedDouble, Maximize2, Users, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import {
  TODAY,
  addDays,
  calculateNights,
  formatINR,
} from '../../utils/hotelLogic';
import { usePublicAvailability } from '../../services/usePublicAvailability';

export default function RoomDetailsPage() {
  const { hotelSlug, categoryId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, bookingDraft, setBookingDraft } = useHotelSaaS();

  const hotel = state.hotels.find((h) => h.slug === hotelSlug);
  const category = state.roomCategories.find(
    (c) => c.id === categoryId && (!hotel || c.tenantId === hotel.id)
  );

  const [checkIn, setCheckIn] = useState(
    searchParams.get('checkIn') || bookingDraft.checkIn || addDays(TODAY, 1)
  );
  const [checkOut, setCheckOut] = useState(
    searchParams.get('checkOut') || bookingDraft.checkOut || addDays(TODAY, 3)
  );
  const [roomCount, setRoomCount] = useState(
    Number(searchParams.get('rooms') || bookingDraft.roomCount || 1)
  );
  const [selectedMealPlanId, setSelectedMealPlanId] = useState(
    category?.mealPlans?.[0]?.id || 'ep'
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const { loading: availLoading, categoriesById: liveAvailability } = usePublicAvailability({
    propertyId: hotel?.id,
    checkIn,
    checkOut,
    numberOfRooms: roomCount,
  });

  if (!hotel || !category) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#1C1917]">Room Category Not Found</h1>
        <Link to="/hotels" className="text-sm font-medium text-[#542B32] underline">
          Return to Suites &amp; Chambers
        </Link>
      </div>
    );
  }

  const availInfo = liveAvailability[category.id];
  const availableCount = availInfo ? Number(availInfo.availableCount || 0) : 0;
  const nightlyRate = availInfo?.averageNightlyRate ?? category.basePrice;
  const nights = calculateNights(checkIn, checkOut);
  const activeMealPlans = availInfo?.mealPlans?.length ? availInfo.mealPlans : category.mealPlans || [];
  const mealPlan = activeMealPlans.find((m) => m.id === selectedMealPlanId) || {
    id: 'ep',
    name: 'Room Only',
    extraPerNight: 0,
  };
  const estimatedSubtotal = (nightlyRate + mealPlan.extraPerNight) * nights * roomCount;
  const canProceed = !availLoading && availableCount >= roomCount;

  const handleReserve = () => {
    setBookingDraft((prev) => ({
      ...prev,
      hotelId: hotel.id,
      categoryId: category.id,
      checkIn,
      checkOut,
      roomCount,
      mealPlanId: selectedMealPlanId,
    }));
    navigate(
      `/booking?hotelId=${hotel.id}&categoryId=${category.id}&checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}&mealPlan=${selectedMealPlanId}`
    );
  };

  return (
    <div className="bg-[#FBF9F5] min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <Link
          to="/hotels"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#542B32] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to {hotel.name} Suites
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E6DEC8] shadow-sm">
                <SafeImage
                  src={(category.images || [])[activeImageIdx] || category.image}
                  alt={category.name}
                  className="w-full h-full object-cover"
                  fallbackTitle={category.name}
                />
              </div>
              {Array.isArray(category.images) && category.images.length > 1 && (
                <div className="grid grid-cols-3 gap-3">
                  {category.images.slice(0, 3).map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`aspect-[16/10] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        activeImageIdx === idx
                          ? 'border-[#542B32] shadow-sm'
                          : 'border-[#E6DEC8] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <SafeImage
                        src={imgUrl}
                        alt={`${category.name} ${idx + 1}`}
                        className="w-full h-full object-cover"
                        fallbackTitle={category.name}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="text-[11px] text-[#8A6A33] font-semibold uppercase tracking-[0.18em]">
                {hotel.name} · {hotel.city}
              </div>
              <h1 className="font-serif text-4xl text-[#1C1917]">{category.name}</h1>
              <p className="text-base text-[#57534E] leading-relaxed">{category.description}</p>

              <div className="grid grid-cols-3 gap-4 py-5 border-y border-[#E6DEC8]">
                <div className="flex items-center gap-2.5 text-sm">
                  <Maximize2 className="w-4 h-4 text-[#C4A46A]" />
                  <span>{category.sizeSqFt} sq ft</span>
                </div>
                <div className="flex items-center gap-2.5 text-sm">
                  <BedDouble className="w-4 h-4 text-[#C4A46A]" />
                  <span>{category.bedType}</span>
                </div>
                <div className="flex items-center gap-2.5 text-sm">
                  <Users className="w-4 h-4 text-[#C4A46A]" />
                  <span>
                    Up to {category.maxAdults} Adults, {category.maxChildren} Child
                  </span>
                </div>
              </div>

              <div>
                <h2 className="font-serif text-2xl text-[#1C1917] mb-3">Suite Amenities</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {category.amenities.map((am) => (
                    <div key={am} className="flex items-center gap-2 text-sm text-[#1C1917]/85">
                      <CheckCircle2 className="w-4 h-4 text-[#173F35] shrink-0" />
                      <span>{am}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Reservation Card */}
          <aside className="lg:col-span-5">
            <div className="bg-white border border-[#E6DEC8] rounded-xl p-6 space-y-6 sticky top-24 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="flex items-baseline justify-between border-b border-[#E6DEC8] pb-4">
                <div>
                  <span className="font-serif text-3xl text-[#542B32] tabular-nums">
                    {formatINR(nightlyRate)}
                  </span>
                  <span className="text-xs text-[#57534E]"> / night</span>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    availLoading ? 'text-[#78716C]' : availableCount > 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {availLoading
                    ? 'Checking availability…'
                    : availableCount === 0
                    ? 'Rooms Full'
                    : `${availableCount} ${availableCount === 1 ? 'room' : 'rooms'} available`}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#262522]/70 mb-1">Check-in</label>
                  <input
                    type="date"
                    min={TODAY}
                    value={checkIn}
                    onChange={(e) => {
                      const v = e.target.value;
                      setCheckIn(v);
                      if (checkOut <= v) setCheckOut(addDays(v, 1));
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#262522]/70 mb-1">Check-out</label>
                  <input
                    type="date"
                    min={addDays(checkIn, 1)}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#262522]/70 mb-1">
                  Number of Rooms
                </label>
                <select
                  value={roomCount}
                  onChange={(e) => setRoomCount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n} disabled={n > availableCount && availableCount > 0}>
                      {n} {n === 1 ? 'Room' : 'Rooms'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#262522]/70 mb-2">Meal Plan</label>
                <div className="space-y-2">
                  {activeMealPlans.map((mp) => (
                    <label
                      key={mp.id}
                      className={`flex items-center justify-between p-3 rounded-md border text-sm cursor-pointer ${
                        selectedMealPlanId === mp.id
                          ? 'border-[#542B32] bg-[#542B32]/5'
                          : 'border-[#EAE3D7] bg-[#F8F5EF]/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="mealPlan"
                          checked={selectedMealPlanId === mp.id}
                          onChange={() => setSelectedMealPlanId(mp.id)}
                          className="accent-[#542B32]"
                        />
                        <span>{mp.name}</span>
                      </span>
                      <span className="text-xs font-medium text-[#542B32] tabular-nums">
                        {mp.extraPerNight === 0 ? 'Included' : `+${formatINR(mp.extraPerNight)}/night`}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#EAE3D7] space-y-2 text-sm">
                <div className="flex justify-between text-[#262522]/75">
                  <span>
                    {nights} {nights === 1 ? 'night' : 'nights'} × {roomCount}{' '}
                    {roomCount === 1 ? 'room' : 'rooms'}
                  </span>
                  <span className="tabular-nums font-medium">{formatINR(estimatedSubtotal)}</span>
                </div>
                {availInfo && nightlyRate !== category.basePrice && (
                  <div className="text-xs text-[#8A6A33]">
                    Dynamic pricing applied (Base {formatINR(category.basePrice)}/nt → Avg {formatINR(nightlyRate)}/nt)
                  </div>
                )}
                <div className="text-xs text-[#262522]/60">
                  Applicable GST and promotional codes calculated at checkout.
                </div>
              </div>

              <button
                type="button"
                disabled={!canProceed}
                onClick={handleReserve}
                className="w-full py-3 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-semibold rounded-md transition-colors disabled:opacity-45 cursor-pointer"
              >
                {availLoading
                  ? 'Checking Room Availability…'
                  : canProceed
                  ? 'Continue to Reservation'
                  : availableCount === 0
                  ? 'Rooms Full for Selected Dates'
                  : 'Insufficient Inventory for Selected Dates'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
