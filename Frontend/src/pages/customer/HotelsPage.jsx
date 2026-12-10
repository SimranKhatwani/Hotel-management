import React, { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BedDouble, Maximize2, Users, SlidersHorizontal, X } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import BookingSearchBar from '../../components/common/BookingSearchBar';
import {
  TODAY,
  addDays,
  formatINR,
} from '../../utils/hotelLogic';
import { usePublicAvailability } from '../../services/usePublicAvailability';

export default function HotelsPage() {
  const { state, bookingDraft } = useHotelSaaS();
  const [searchParams] = useSearchParams();

  const requestedHotelId = searchParams.get('hotelId');
  const hotel =
    state.hotels.find((h) => h.id === requestedHotelId) ||
    state.hotels.find((h) => h.status === 'Active') ||
    state.hotels[0];
  const categories = state.roomCategories.filter((c) => c.tenantId === hotel?.id);

  const checkIn = searchParams.get('checkIn') || bookingDraft.checkIn || addDays(TODAY, 1);
  const checkOut = searchParams.get('checkOut') || bookingDraft.checkOut || addDays(TODAY, 3);
  const adults = Number(searchParams.get('adults') || bookingDraft.adults || 2);
  const children = Number(searchParams.get('children') || bookingDraft.children || 0);
  const roomCount = Number(searchParams.get('rooms') || bookingDraft.roomCount || 1);

  const { loading: availLoading, categoriesById: liveAvailability } = usePublicAvailability({
    propertyId: hotel?.id,
    checkIn,
    checkOut,
    adults,
    numberOfRooms: roomCount,
  });

  const [maxPrice, setMaxPrice] = useState(100000);
  const [minGuests, setMinGuests] = useState(1);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [sortBy, setSortBy] = useState('recommended');

  const commonAmenities = ['Butler', 'Terrace', 'Plunge Pool', 'Courtyard', 'Garden View', 'Tub'];

  const filtered = useMemo(() => {
    const rateFor = (cat) => liveAvailability[cat.id]?.averageNightlyRate ?? cat.basePrice;
    let list = categories.filter((c) => {
      if (rateFor(c) > maxPrice) return false;
      if (c.maxAdults + c.maxChildren < minGuests) return false;
      if (selectedAmenities.length > 0) {
        const joined = `${c.name} ${c.description} ${c.amenities.join(' ')}`.toLowerCase();
        if (!selectedAmenities.every((am) => joined.includes(am.toLowerCase()))) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') list = [...list].sort((a, b) => rateFor(a) - rateFor(b));
    else if (sortBy === 'price-desc') list = [...list].sort((a, b) => rateFor(b) - rateFor(a));
    else if (sortBy === 'size') list = [...list].sort((a, b) => b.sizeSqFt - a.sizeSqFt);
    return list;
  }, [categories, liveAvailability, maxPrice, minGuests, selectedAmenities, sortBy]);

  const toggleAmenity = (am) => {
    setSelectedAmenities((prev) =>
      prev.includes(am) ? prev.filter((a) => a !== am) : [...prev, am]
    );
  };

  const resetFilters = () => {
    setMaxPrice(100000);
    setMinGuests(1);
    setSelectedAmenities([]);
    setSortBy('recommended');
  };

  return (
    <div className="bg-[#FBF9F5] min-h-screen">
      <div className="bg-[#542B32] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div>
            <div className="text-xs tracking-[0.18em] uppercase text-[#E7CFA0] font-medium mb-2">
              {hotel?.name} · {hotel?.city}
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl">Palace Suites &amp; Chambers</h1>
          </div>
          <BookingSearchBar initialHotelId={hotel?.id} compact />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 space-y-6 bg-white border border-[#E6DEC8] rounded-xl p-6 h-fit">
          <div className="flex items-center justify-between border-b border-[#EFECE4] pb-3">
            <div className="flex items-center gap-2 font-semibold text-sm text-[#1C1917]">
              <SlidersHorizontal className="w-4 h-4 text-[#542B32]" />
              Refine Suites
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-[#542B32] hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#44403C] mb-2">
              <span>Max Nightly Tariff</span>
              <span className="tabular-nums text-[#542B32]">{formatINR(maxPrice)}</span>
            </div>
            <input
              type="range"
              min={1000}
              max={100000}
              step={1000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#542B32]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-2">
              Minimum Guest Capacity
            </label>
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setMinGuests(g)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    minGuests === g
                      ? 'bg-[#542B32] text-white border-[#542B32]'
                      : 'bg-[#FAF8F4] text-[#262522] border-[#E6DEC8]'
                  }`}
                >
                  {g}+
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-2">
              Suite Highlights
            </label>
            <div className="space-y-2">
              {commonAmenities.map((am) => (
                <label key={am} className="flex items-center gap-2 text-sm text-[#44403C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedAmenities.includes(am)}
                    onChange={() => toggleAmenity(am)}
                    className="accent-[#542B32] rounded"
                  />
                  <span>{am}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>

        {/* Suite Results */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E6DEC8] rounded-xl px-5 py-3.5">
            <div className="text-sm text-[#44403C]">
              Showing <strong className="text-[#1C1917] tabular-nums">{filtered.length}</strong> suite{' '}
              {filtered.length === 1 ? 'category' : 'categories'} · Dates{' '}
              <span className="font-mono text-xs tabular-nums">
                {checkIn} → {checkOut}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6B655C]">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-1.5 text-sm bg-[#FAF8F4] border border-[#E6DEC8] rounded-lg"
              >
                <option value="recommended">Recommended</option>
                <option value="price-asc">Tariff: Low to High</option>
                <option value="price-desc">Tariff: High to Low</option>
                <option value="size">Largest Suite First</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white border border-[#E6DEC8] rounded-xl p-12 text-center space-y-4">
              <X className="w-8 h-8 text-[#542B32]/50 mx-auto" />
              <h3 className="font-serif text-2xl">No Matching Suites</h3>
              <p className="text-sm text-[#6B655C] max-w-md mx-auto">
                Adjust your tariff ceiling or suite feature filters to view all accommodations at {hotel?.name}.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2 bg-[#542B32] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {filtered.map((cat) => {
                const availInfo = liveAvailability[cat.id];
                const availCount = availInfo ? Number(availInfo.availableCount || 0) : 0;
                const effectiveRate = availInfo?.averageNightlyRate ?? cat.basePrice;
                const canBook = availCount >= roomCount;

                return (
                  <div
                    key={cat.id}
                    className="bg-white border border-[#E6DEC8] rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
                  >
                    <div className="md:col-span-5 relative aspect-[4/3] md:aspect-auto min-h-[240px]">
                      <SafeImage
                        src={cat.image}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                        fallbackTitle={cat.name}
                      />
                    </div>
                    <div className="md:col-span-7 p-6 flex flex-col justify-between space-y-5">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B655C]">
                          <span className="inline-flex items-center gap-1">
                            <Maximize2 className="w-3.5 h-3.5 text-[#B6914F]" />
                            {cat.sizeSqFt} sq ft
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="w-3.5 h-3.5 text-[#B6914F]" />
                            {cat.bedType}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-[#B6914F]" />
                            Up to {cat.maxAdults} Adults, {cat.maxChildren} Child
                          </span>
                        </div>
                        <h2 className="font-serif text-2xl text-[#1C1917]">{cat.name}</h2>
                        <p className="text-sm text-[#44403C] leading-relaxed">{cat.description}</p>
                        <div className="text-xs text-[#6B655C] pt-1">
                          Amenities: {cat.amenities.join(' · ')}
                        </div>
                        <div
                          className={`text-xs font-semibold pt-1 ${
                            availLoading
                              ? 'text-[#78716C]'
                              : availCount > 0
                              ? 'text-[#173F35]'
                              : 'text-[#991B1B]'
                          }`}
                        >
                          {availLoading
                            ? `Checking availability for ${checkIn} → ${checkOut}…`
                            : availCount > 0
                            ? `${availCount} suite(s) available for ${checkIn} → ${checkOut}`
                            : 'Sold out for selected dates'}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <span className="text-xs text-[#6B655C] block">Nightly Tariff</span>
                          <span className="font-serif text-2xl text-[#542B32] tabular-nums">
                            {formatINR(effectiveRate)}
                          </span>
                          <span className="text-xs text-[#6B655C]"> / night + GST</span>
                          {effectiveRate !== cat.basePrice && (
                            <span className="block text-[11px] text-[#8A6A33]">
                              Dynamic rule active (Base {formatINR(cat.basePrice)})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <Link
                            to={`/rooms/${hotel.slug}/${cat.id}?checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}`}
                            className="px-4 py-2 border border-[#542B32] text-[#542B32] hover:bg-[#542B32]/5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                          >
                            Suite Details
                          </Link>
                          <Link
                            to={
                              canBook
                                ? `/booking?hotelId=${hotel.id}&categoryId=${cat.id}&checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}&children=${children}&rooms=${roomCount}`
                                : `/rooms/${hotel.slug}/${cat.id}?checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}`
                            }
                            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                              canBook
                                ? 'bg-[#542B32] hover:bg-[#3F1F25] text-white'
                                : 'bg-[#EFECE4] text-[#78716C]'
                            }`}
                          >
                            {availLoading ? 'Checking…' : canBook ? 'Reserve Now' : 'Check Other Dates'}
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
