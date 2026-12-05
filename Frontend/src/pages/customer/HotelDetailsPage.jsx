import React, { useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Star,
  Clock,
  Utensils,
  Flower2,
  Waves,
  CheckCircle2,
  Phone,
  Mail,
  Heart,
  Compass,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import { NotFoundPage } from './EditorialPages';
import {
  TODAY,
  addDays,
  formatINR,
  getAvailableRoomsForCategory,
  getEffectiveNightlyRate,
} from '../../utils/hotelLogic';

export default function HotelDetailsPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, bookingDraft, setBookingDraft, toggleWishlist } = useHotelSaaS();

  const hotel = state.hotels.find((h) => h.slug === slug);

  const [checkIn, setCheckIn] = useState(
    searchParams.get('checkIn') || bookingDraft.checkIn || addDays(TODAY, 1)
  );
  const [checkOut, setCheckOut] = useState(
    searchParams.get('checkOut') || bookingDraft.checkOut || addDays(TODAY, 3)
  );
  const [roomCount, setRoomCount] = useState(
    Number(searchParams.get('rooms') || bookingDraft.roomCount || 1)
  );

  if (!hotel) {
    return <NotFoundPage />;
  }

  if (hotel.status !== 'Active') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-serif text-4xl text-[#1C1917]">{hotel.name}</h1>
        <p className="text-sm text-[#57534E]">
          The property is currently undergoing seasonal restoration and is not accepting online reservations.
        </p>
        <Link
          to="/"
          className="inline-block px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
        >
          Return to Palace Home
        </Link>
      </div>
    );
  }

  const primaryColor = hotel.cms?.primaryColor || '#542B32';
  const accentColor = hotel.cms?.accentColor || '#C4A46A';
  const categories = state.roomCategories.filter((c) => c.tenantId === hotel.id);
  const hotelReviews = state.reviews.filter((r) => r.tenantId === hotel.id);
  const isWished = state.wishlist.includes(hotel.id);

  const handleBookCategory = (categoryId) => {
    setBookingDraft((prev) => ({
      ...prev,
      hotelId: hotel.id,
      categoryId,
      checkIn,
      checkOut,
      roomCount,
    }));
    navigate(`/booking?hotelId=${hotel.id}&categoryId=${categoryId}&checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}`);
  };

  return (
    <div className="bg-[#FBF9F5] text-[#1C1917]">
      {/* CMS Offer Banner */}
      {hotel.cms?.featuredOfferBanner && (
        <div
          className="text-center py-2.5 px-4 text-xs font-medium text-white"
          style={{ backgroundColor: primaryColor }}
        >
          {hotel.cms.featuredOfferBanner}
        </div>
      )}

      {/* Property Hero */}
      <section className="relative min-h-[65vh] flex items-end pb-14 pt-24 overflow-hidden">
        <SafeImage
          src={hotel.heroImage}
          alt={hotel.name}
          className="absolute inset-0 w-full h-full object-cover"
          fallbackTitle={hotel.name}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4 text-white">
            <div className="flex items-center gap-3">
              {hotel.logoUrl ? (
                <img
                  src={hotel.logoUrl}
                  alt={hotel.name}
                  className="h-10 w-auto rounded bg-white/95 p-1"
                />
              ) : (
                <span
                  className="px-2.5 py-1 text-xs font-serif font-semibold tracking-widest rounded border"
                  style={{ borderColor: accentColor, color: accentColor }}
                >
                  {hotel.logoText}
                </span>
              )}
              <span className="text-xs tracking-wider uppercase text-white/80">
                {hotel.city}, {hotel.state} · {hotel.starRating}-Star {hotel.category}
              </span>
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl leading-tight">
              {hotel.cms?.heroHeadline || hotel.name}
            </h1>
            <p className="text-base text-white/85 max-w-2xl leading-relaxed">
              {hotel.cms?.heroSubheadline || hotel.description}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => toggleWishlist(hotel.id)}
              className="p-3 rounded-md bg-white/90 text-[#262522] hover:bg-white cursor-pointer"
              aria-label="Save property"
            >
              <Heart className={`w-4 h-4 ${isWished ? 'fill-[#542B32] text-[#542B32]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => handleBookCategory(categories[0]?.id)}
              className="px-6 py-3 text-white text-sm font-semibold rounded-md transition-opacity hover:opacity-95 cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              Check Availability &amp; Book
            </button>
          </div>
        </div>
      </section>

      {/* Date Bar for Live Room Inventory */}
      <section className="bg-white border-b border-[#EAE3D7] py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-end gap-4 justify-between">
          <div>
            <div className="text-xs font-semibold text-[#262522]/60">Live Room Availability</div>
            <div className="font-serif text-xl text-[#262522]">{hotel.name}</div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] text-[#262522]/65 mb-1">Check-in</label>
              <input
                type="date"
                min={TODAY}
                value={checkIn}
                onChange={(e) => {
                  const v = e.target.value;
                  setCheckIn(v);
                  if (checkOut <= v) setCheckOut(addDays(v, 1));
                }}
                className="px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#262522]/65 mb-1">Check-out</label>
              <input
                type="date"
                min={addDays(checkIn, 1)}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#262522]/65 mb-1">Rooms</label>
              <select
                value={roomCount}
                onChange={(e) => setRoomCount(Number(e.target.value))}
                className="px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Room' : 'Rooms'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
        {/* Overview & Gallery */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-4">
            <div className="text-xs tracking-[0.16em] uppercase font-semibold" style={{ color: primaryColor }}>
              {hotel.cms?.aboutHeading || 'The Sanctuary'}
            </div>
            <h2 className="font-serif text-3xl text-[#262522]">{hotel.name}</h2>
            <p className="text-sm text-[#262522]/80 leading-relaxed">{hotel.description}</p>
            {hotel.cms?.aboutCopy && (
              <p className="text-sm text-[#262522]/75 leading-relaxed">{hotel.cms.aboutCopy}</p>
            )}

            <div className="pt-4 grid grid-cols-2 gap-4 border-t border-[#EAE3D7] text-sm">
              <div className="flex items-center gap-2 text-[#262522]/80">
                <Clock className="w-4 h-4 text-[#C4A46A]" />
                <span>Check-in: {hotel.checkInTime}</span>
              </div>
              <div className="flex items-center gap-2 text-[#262522]/80">
                <Clock className="w-4 h-4 text-[#C4A46A]" />
                <span>Check-out: {hotel.checkOutTime}</span>
              </div>
              <div className="flex items-center gap-2 text-[#262522]/80 col-span-2">
                <MapPin className="w-4 h-4 text-[#C4A46A] shrink-0" />
                <span>{hotel.address}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3">
            {(hotel.gallery || []).slice(0, 4).map((imgUrl, idx) => (
              <div key={idx} className="aspect-[4/3] rounded-lg overflow-hidden border border-[#EAE3D7]">
                <SafeImage src={imgUrl} alt={`${hotel.name} view ${idx + 1}`} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </section>

        {/* Room Categories */}
        <section id="rooms" className="space-y-8">
          <div>
            <div className="text-xs tracking-[0.16em] uppercase font-semibold" style={{ color: primaryColor }}>
              Suites &amp; Chambers
            </div>
            <h2 className="font-serif text-3xl text-[#262522] mt-1">
              Select Your Accommodation
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {categories.map((cat) => {
              const availRooms = getAvailableRoomsForCategory(
                state.rooms,
                state.bookings,
                state.blockedDates,
                hotel.id,
                cat.id,
                checkIn,
                checkOut
              );
              const effectivePrice = getEffectiveNightlyRate({
                basePrice: cat.basePrice,
                rateRules: state.rateRules,
                tenantId: hotel.id,
                categoryId: cat.id,
                checkIn,
              });
              const canBook = availRooms.length >= roomCount;

              return (
                <div
                  key={cat.id}
                  className="bg-white border border-[#EAE3D7] rounded-lg overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] overflow-hidden">
                    <SafeImage src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-[#262522]/65">
                        <span>
                          {cat.sizeSqFt} sq ft · {cat.bedType} · Up to {cat.maxAdults} Adults
                        </span>
                        <span
                          className={`font-semibold ${
                            canBook ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {availRooms.length} available
                        </span>
                      </div>
                      <h3 className="font-serif text-2xl text-[#262522]">{cat.name}</h3>
                      <p className="text-sm text-[#262522]/75 leading-relaxed">{cat.description}</p>
                      <div className="text-xs text-[#262522]/65 pt-1">
                        {cat.amenities.join(' · ')}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#EAE3D7] flex items-center justify-between gap-4">
                      <div>
                        <div className="font-serif text-2xl tabular-nums" style={{ color: primaryColor }}>
                          {formatINR(effectivePrice)}
                          <span className="font-sans text-xs text-[#262522]/60"> / night</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Link
                          to={`/rooms/${hotel.slug}/${cat.id}?checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}`}
                          className="px-3.5 py-2 text-xs font-semibold border border-[#EAE3D7] rounded-md hover:bg-[#F8F5EF]"
                        >
                          Room Details
                        </Link>
                        <button
                          type="button"
                          disabled={!canBook}
                          onClick={() => handleBookCategory(cat.id)}
                          className="px-4 py-2 text-xs font-semibold text-white rounded-md disabled:opacity-45 cursor-pointer"
                          style={{ backgroundColor: primaryColor }}
                        >
                          {canBook ? 'Book Now' : 'Sold Out'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Dining, Spa, Pool & Amenities */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: primaryColor }}>
              <Utensils className="w-4 h-4" />
              Signature Restaurants
            </div>
            <div className="space-y-4">
              {(hotel.restaurants || []).map((r, i) => (
                <div key={i} className="pb-3 border-b border-[#EAE3D7] last:border-none last:pb-0">
                  <div className="font-serif text-lg text-[#262522]">{r.name}</div>
                  <div className="text-xs text-[#262522]/70">
                    {r.cuisine} · {r.timing}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: primaryColor }}>
              <Flower2 className="w-4 h-4" />
              Spa &amp; Swimming Pool
            </div>
            <div className="space-y-3 text-sm text-[#262522]/80">
              <div>
                <div className="font-semibold text-[#262522]">{hotel.spaName}</div>
                <p className="text-xs text-[#262522]/70 mt-1">
                  Bespoke Ayurvedic therapies, thermal plunge baths, and holistic mindfulness suites.
                </p>
              </div>
              <div className="pt-3 border-t border-[#EAE3D7] flex items-start gap-2">
                <Waves className="w-4 h-4 text-[#C4A46A] shrink-0 mt-0.5" />
                <p className="text-xs text-[#262522]/75">{hotel.poolDetails}</p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: primaryColor }}>
              <Compass className="w-4 h-4" />
              Nearby Attractions &amp; Amenities
            </div>
            <ul className="space-y-2 text-xs text-[#262522]/80">
              {(hotel.nearbyAttractions || []).map((attr, i) => (
                <li key={i} className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#C4A46A]" />
                  <span>{attr}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3 border-t border-[#EAE3D7] space-y-1.5">
              {(hotel.amenities || []).slice(0, 4).map((am, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-[#262522]/75">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#173F35]" />
                  <span>{am}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Policies, Location & Reviews */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <h3 className="font-serif text-2xl text-[#262522]">Hotel Policies &amp; Concierge</h3>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="font-semibold text-xs text-[#262522]/60">Cancellation</dt>
                <dd className="text-[#262522]/85 mt-0.5">{hotel.policies?.cancellation}</dd>
              </div>
              <div>
                <dt className="font-semibold text-xs text-[#262522]/60">Children &amp; Extra Beds</dt>
                <dd className="text-[#262522]/85 mt-0.5">{hotel.policies?.children}</dd>
              </div>
              <div>
                <dt className="font-semibold text-xs text-[#262522]/60">Identification</dt>
                <dd className="text-[#262522]/85 mt-0.5">{hotel.policies?.idProof}</dd>
              </div>
            </dl>
            <div className="pt-4 border-t border-[#EAE3D7] flex flex-wrap gap-6 text-xs text-[#262522]/75">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#C4A46A]" /> {hotel.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#C4A46A]" /> {hotel.email}
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl text-[#262522]">Guest Reviews</h3>
              <span className="text-xs font-semibold text-[#542B32] inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#C4A46A] text-[#C4A46A]" />
                {hotel.guestRating} / 5 ({hotel.reviewCount} verified)
              </span>
            </div>
            {hotelReviews.length === 0 ? (
              <p className="text-sm text-[#262522]/70">Verified patron reviews will appear after upcoming stays.</p>
            ) : (
              <div className="space-y-4">
                {hotelReviews.map((rev) => (
                  <div key={rev.id} className="pb-3 border-b border-[#EAE3D7] last:border-none last:pb-0">
                    <div className="flex items-center justify-between text-xs text-[#262522]/65">
                      <span className="font-semibold text-[#262522]">{rev.guestName}</span>
                      <span>{rev.date}</span>
                    </div>
                    <div className="font-medium text-sm text-[#262522] mt-1">{rev.title}</div>
                    <p className="text-xs text-[#262522]/75 mt-1 leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
