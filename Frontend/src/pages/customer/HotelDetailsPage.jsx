import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Star,
  Clock,
  Utensils,
  Flower2,
  CheckCircle2,
  Phone,
  Mail,
  Compass,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import TableReservationModal from '../../components/common/TableReservationModal';
import WebsiteContentLink from '../../components/common/WebsiteContentLink';
import { NotFoundPage } from './EditorialPages';
import { usePublicWebsiteContent } from '../../services/usePublicWebsiteContent';
import { websiteImageUrl } from '../../services/hotelBackendApi';
import {
  TODAY,
  addDays,
  formatINR,
} from '../../utils/hotelLogic';
import { usePublicAvailability } from '../../services/usePublicAvailability';

export default function HotelDetailsPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, bookingDraft, setBookingDraft, loadPublicHotelBySlug } = useHotelSaaS();

  const hotel = state.hotels.find((h) => h.slug === slug);
  const [hotelLookupLoading, setHotelLookupLoading] = useState(false);
  const [hotelLookupError, setHotelLookupError] = useState('');
  const [lookupAttempt, setLookupAttempt] = useState(0);

  useEffect(() => {
    if (hotel || state.loadingPublic || !slug) return undefined;

    let active = true;
    setHotelLookupError('');
    setHotelLookupLoading(true);

    loadPublicHotelBySlug(slug)
      .catch((error) => {
        if (active && error?.response?.status !== 404) {
          setHotelLookupError('The hotel website could not be loaded. Please try again.');
        }
      })
      .finally(() => {
        if (active) setHotelLookupLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hotel, loadPublicHotelBySlug, lookupAttempt, slug, state.loadingPublic]);

  const { items: websiteItems, loading: contentLoading, error: contentError } = usePublicWebsiteContent(hotel?.id);
  const banners = websiteItems.filter((item) => item.type === 'BANNER');
  const heroBanner = banners.find((item) =>
    ['hero', 'home hero', 'homepage hero'].includes((item.category || '').trim().toLowerCase())
  ) || banners[0];
  const aboutPage = websiteItems.find((item) => item.type === 'PAGE' && item.pageKey === 'about');
  const restaurants = websiteItems.filter((item) => item.type === 'DINING');
  const spas = websiteItems.filter((item) => item.type === 'SPA');
  const experiences = websiteItems.filter((item) => item.type === 'EXPERIENCE');
  const offers = websiteItems.filter((item) => item.type === 'OFFER');
  const contentGallery = websiteItems.flatMap((item) => [
    ...(item.coverImage ? [item.coverImage] : []),
    ...(item.galleryImages || []),
  ]);
  const hotelGallery = contentGallery.length ? contentGallery : hotel?.gallery || [];

  const [checkIn, setCheckIn] = useState(
    searchParams.get('checkIn') || bookingDraft.checkIn || addDays(TODAY, 1)
  );
  const [checkOut, setCheckOut] = useState(
    searchParams.get('checkOut') || bookingDraft.checkOut || addDays(TODAY, 3)
  );
  const [roomCount, setRoomCount] = useState(
    Number(searchParams.get('rooms') || bookingDraft.roomCount || 1)
  );
  const [reserveVenue, setReserveVenue] = useState(null);

  const { categoriesById: liveAvailability } = usePublicAvailability({
    propertyId: hotel?.id,
    checkIn,
    checkOut,
    numberOfRooms: roomCount,
  });

  if (!hotel) {
    if (state.loadingPublic || hotelLookupLoading) {
      return (
        <div role="status" className="max-w-3xl mx-auto px-4 py-24 text-center text-sm text-[#57534E]">
          Loading hotel website…
        </div>
      );
    }
    if (hotelLookupError) {
      return (
        <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
          <p role="alert" className="text-sm text-[#57534E]">{hotelLookupError}</p>
          <button
            type="button"
            onClick={() => setLookupAttempt((attempt) => attempt + 1)}
            className="inline-block px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
          >
            Try Again
          </button>
        </div>
      );
    }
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
          to="/hotels"
          className="inline-block px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
        >
          Browse Hotels
        </Link>
      </div>
    );
  }

  const primaryColor = hotel.cms?.primaryColor || '#542B32';
  const accentColor = hotel.cms?.accentColor || '#C4A46A';
  const categories = state.roomCategories.filter((c) => c.tenantId === hotel.id);
  const hotelReviews = state.reviews.filter((r) => r.tenantId === hotel.id);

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
      {/* Website Hero Banner */}
      {heroBanner?.subheading && (
        <div
          className="text-center py-2.5 px-4 text-xs font-medium text-white"
          style={{ backgroundColor: primaryColor }}
        >
          {heroBanner.subheading}
        </div>
      )}

      {/* Property Hero */}
      <section className="relative min-h-[65vh] flex items-end pb-14 pt-24 overflow-hidden">
        <picture className="absolute inset-0 w-full h-full">
          {heroBanner?.mobileImage && <source media="(max-width: 767px)" srcSet={websiteImageUrl(heroBanner.mobileImage)} />}
          <SafeImage
            src={websiteImageUrl(heroBanner?.desktopImage || heroBanner?.coverImage || hotel.heroImage)}
            alt={hotel.name}
            className="w-full h-full object-cover"
            fallbackTitle={hotel.name}
          />
        </picture>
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
              {heroBanner?.heading || heroBanner?.title || hotel.cms?.heroHeadline || hotel.name}
            </h1>
            <p className="text-base text-white/85 max-w-2xl leading-relaxed">
              {heroBanner?.description || heroBanner?.shortDescription || hotel.cms?.heroSubheadline || hotel.description}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleBookCategory(categories[0]?.id)}
              className="px-6 py-3 text-white text-sm font-semibold rounded-md transition-opacity hover:opacity-95 cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              Check Availability &amp; Book
            </button>
            {heroBanner?.ctaLabel && (
              <WebsiteContentLink
                content={heroBanner}
                defaultTo="/booking"
                className="px-6 py-3 bg-white/90 text-[#262522] text-sm font-semibold rounded-md"
              >
                {heroBanner.ctaLabel}
              </WebsiteContentLink>
            )}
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
              {aboutPage?.category || 'About the Hotel'}
            </div>
            <h2 className="font-serif text-3xl text-[#262522]">{aboutPage?.heading || aboutPage?.title || hotel.name}</h2>
            <p className="text-sm text-[#262522]/80 leading-relaxed">{aboutPage?.description || aboutPage?.shortDescription || hotel.description}</p>
            {(aboutPage?.contentBlocks || []).map((block, index) => (
              <div key={`${block.heading}-${index}`} className="space-y-2">
                {block.image && <SafeImage src={websiteImageUrl(block.image)} alt={block.heading} className="w-full aspect-[16/9] rounded-lg object-cover" />}
                {block.heading && <h3 className="font-serif text-xl text-[#262522]">{block.heading}</h3>}
                <p className="text-sm text-[#262522]/75 leading-relaxed">{block.body}</p>
              </div>
            ))}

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
            {hotelGallery.slice(0, 4).map((imgUrl, idx) => (
              <div key={idx} className="aspect-[4/3] rounded-lg overflow-hidden border border-[#EAE3D7]">
                <SafeImage src={websiteImageUrl(imgUrl)} alt={`${hotel.name} view ${idx + 1}`} className="w-full h-full object-cover" />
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
              const availInfo = liveAvailability[cat.id];
              const availCount = availInfo ? Number(availInfo.availableCount || 0) : 0;
              const effectivePrice = availInfo?.averageNightlyRate ?? cat.basePrice;
              const canBook = availCount >= roomCount;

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
                          {availCount} available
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

        {contentError && <p role="alert" className="text-sm text-red-700">{contentError}</p>}
        {contentLoading && <p className="text-sm text-[#57534E]">Loading hotel content…</p>}

        {/* Dining, Spa & Experiences */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: primaryColor }}>
              <Utensils className="w-4 h-4" />
              Dining &amp; Restaurants
            </div>
            <div className="space-y-4">
              {!restaurants.length && !contentLoading && <p className="text-xs text-[#262522]/70">No published dining content is available.</p>}
              {restaurants.map((restaurant) => (
                <article key={restaurant._id} className="pb-4 border-b border-[#EAE3D7] last:border-none last:pb-0 space-y-2.5">
                  {restaurant.coverImage && <SafeImage src={websiteImageUrl(restaurant.coverImage)} alt={restaurant.title} className="w-full aspect-[4/3] rounded-lg object-cover" />}
                  <div className="space-y-1">
                    {restaurant.category && (
                      <div className="text-[10px] uppercase tracking-[0.14em] text-[#8A6A33] font-semibold">
                        {restaurant.category}
                      </div>
                    )}
                    <div className="font-serif text-lg text-[#262522]">{restaurant.title}</div>
                    <p className="text-xs text-[#262522]/75 leading-relaxed">{restaurant.shortDescription || restaurant.description}</p>
                  </div>
                  {(restaurant.cuisineType || restaurant.openingHours || restaurant.location) && (
                    <div className="text-[11px] text-[#262522]/70 space-y-0.5 bg-[#FBF9F5] border border-[#EAE3D7] rounded-md p-2.5">
                      {restaurant.cuisineType && <div className="font-medium text-[#542B32]">{restaurant.cuisineType}</div>}
                      {restaurant.openingHours && <div>Hours: {restaurant.openingHours}</div>}
                      {restaurant.location && <div>Venue: {restaurant.location}</div>}
                    </div>
                  )}
                  {restaurant.menuInformation && (
                    <p className="text-[11px] text-[#57534E] leading-relaxed">{restaurant.menuInformation}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => setReserveVenue(restaurant)}
                    className="inline-block text-xs font-semibold text-[#542B32] hover:underline cursor-pointer"
                  >
                    {restaurant.ctaLabel && !restaurant.ctaLabel.toLowerCase().includes('explore')
                      ? restaurant.ctaLabel
                      : 'Reserve a Table →'}
                  </button>
                </article>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: primaryColor }}>
              <Flower2 className="w-4 h-4" />
              Spa &amp; Wellness
            </div>
            <div className="space-y-4 text-sm text-[#262522]/80">
              {!spas.length && !contentLoading && <p className="text-xs text-[#262522]/70">No published spa content is available.</p>}
              {spas.map((spa) => (
                <article key={spa._id} className="space-y-2 border-b border-[#EAE3D7] last:border-none pb-3 last:pb-0">
                  {spa.coverImage && <SafeImage src={websiteImageUrl(spa.coverImage)} alt={spa.title} className="w-full aspect-[4/3] rounded object-cover" />}
                  <div className="font-serif text-lg text-[#262522]">{spa.title}</div>
                  <p className="text-xs text-[#262522]/70">{spa.shortDescription || spa.description}</p>
                  {spa.openingHours && <p className="text-xs text-[#262522]/70">Hours: {spa.openingHours}</p>}
                  {spa.facilities?.length > 0 && <p className="text-xs text-[#262522]/70">{spa.facilities.join(' · ')}</p>}
                  {spa.treatments?.slice(0, 3).map((treatment, index) => (
                    <p key={`${treatment.name}-${index}`} className="text-xs text-[#262522]/70">
                      {treatment.name}{treatment.durationMinutes ? ` · ${treatment.durationMinutes} min` : ''}
                    </p>
                  ))}
                  <WebsiteContentLink content={spa} defaultTo="/spa" className="inline-block text-xs font-semibold text-[#542B32] hover:underline">
                    {spa.ctaLabel || 'Explore Wellness'}
                  </WebsiteContentLink>
                </article>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: primaryColor }}>
              <Compass className="w-4 h-4" />
              Experiences &amp; Amenities
            </div>
            <div className="space-y-3">
              {!experiences.length && !contentLoading && <p className="text-xs text-[#262522]/70">No published activities are available.</p>}
              {experiences.map((experience) => (
                <article key={experience._id} className="pb-3 border-b border-[#EAE3D7] last:border-none last:pb-0 space-y-1">
                  <div className="font-serif text-base text-[#262522]">{experience.title}</div>
                  <p className="text-xs text-[#262522]/70">{experience.shortDescription || experience.description}</p>
                  {experience.durationMinutes && <p className="text-xs text-[#262522]/70">{experience.durationMinutes} minutes</p>}
                </article>
              ))}
              <div className="pt-3 border-t border-[#EAE3D7] space-y-1.5">
                {(hotel.amenities || []).slice(0, 4).map((am, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-[#262522]/75">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#173F35]" />
                    <span>{am}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {offers.length > 0 && (
          <section className="space-y-6">
            <div>
              <div className="text-xs tracking-[0.16em] uppercase font-semibold" style={{ color: primaryColor }}>Offers &amp; Promotions</div>
              <h2 className="font-serif text-3xl text-[#262522] mt-1">Current Offers</h2>
            </div>
            {contentError && <p role="alert" className="text-sm text-red-700">{contentError}</p>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {offers.map((offer) => (
                <article key={offer._id} className="bg-white border border-[#EAE3D7] rounded-lg overflow-hidden">
                  {offer.coverImage && <SafeImage src={websiteImageUrl(offer.coverImage)} alt={offer.title} className="w-full aspect-[16/9] object-cover" />}
                  <div className="p-5 space-y-3">
                    <div className="text-xs font-semibold text-[#8A6A33]">{offer.category}</div>
                    <h3 className="font-serif text-xl text-[#262522]">{offer.title}</h3>
                    <p className="text-xs text-[#262522]/75">{offer.shortDescription || offer.description}</p>
                    {offer.terms && <p className="text-xs text-[#262522]/70">{offer.terms}</p>}
                    <WebsiteContentLink content={offer} defaultTo="/booking" className="inline-block text-xs font-semibold text-[#542B32] hover:underline">
                      {offer.ctaLabel || 'View Offer'}
                    </WebsiteContentLink>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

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

      <TableReservationModal
        open={Boolean(reserveVenue)}
        onClose={() => setReserveVenue(null)}
        hotel={hotel}
        venue={reserveVenue}
      />
    </div>
  );
}
