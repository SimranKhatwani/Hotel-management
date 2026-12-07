import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Star,
  Utensils,
  Flower2,
  Sparkles,
  Heart,
  Check,
  MapPin,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import BookingSearchBar from '../../components/common/BookingSearchBar';
import { formatINR } from '../../utils/hotelLogic';
import { IMAGES } from '../../data/assets';

export default function HomePage() {
  const { state, toggleWishlist, showToast } = useHotelSaaS();
  const hotel = state.hotels.find((h) => h.status === 'Active') || state.hotels[0];
  const categories = state.roomCategories.filter((c) => c.tenantId === hotel?.id);
  const activeCoupons = state.coupons
    .filter((c) => c.active && (c.tenantId === 'ALL' || c.tenantId === hotel?.id))
    .slice(0, 3);
  const isWished = state.wishlist.includes(hotel?.id);
  const [copiedCode, setCopiedCode] = useState('');

  const primaryColor = hotel?.cms?.primaryColor || '#542B32';
  const accentColor = hotel?.cms?.accentColor || '#C4A46A';

  const handleCopyCoupon = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    showToast(`Promotional code ${code} copied.`);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  return (
    <div className="bg-[#FBF9F5] text-[#262522]">
      {/* CMS Offer Banner */}
      {hotel?.cms?.featuredOfferBanner && (
        <div
          className="text-center py-2.5 px-4 text-xs font-medium text-white tracking-wide"
          style={{ backgroundColor: primaryColor }}
        >
          {hotel.cms.featuredOfferBanner}
        </div>
      )}

      {/* 1. Full-Bleed Architectural Palace Hero */}
      <section className="relative min-h-[82vh] flex items-end pb-14 lg:pb-20 pt-24 overflow-hidden">
        <SafeImage
          src={hotel?.heroImage || IMAGES.jaipurHero}
          alt={hotel?.name || 'Royal Palace Jaipur'}
          className="absolute inset-0 w-full h-full object-cover"
          fallbackTitle={hotel?.name || 'Royal Palace Jaipur'}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#16120F]/92 via-[#16120F]/48 to-[#16120F]/20" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-xs tracking-[0.18em] uppercase font-medium text-[#E7CFA0]">
                <span>{hotel?.city}, {hotel?.state}</span>
                <span aria-hidden="true">·</span>
                <span>Five-Star Heritage Sanctuary</span>
                <span aria-hidden="true">·</span>
                <span>Est. 1835</span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[60px] text-white font-medium leading-[1.08] tracking-tight">
                {hotel?.cms?.heroHeadline || 'Where Rajputana Royalty Meets Timeless Stillness'}
              </h1>
              <p className="text-base sm:text-lg text-[#EAE3D7]/90 leading-relaxed max-w-2xl">
                {hotel?.cms?.heroSubheadline || hotel?.description}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => toggleWishlist(hotel?.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/12 hover:bg-white/20 backdrop-blur-md border border-white/25 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isWished ? 'fill-[#E7CFA0] text-[#E7CFA0]' : ''}`} />
                {isWished ? 'Saved' : 'Save Palace'}
              </button>
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg transition-colors text-[#181512] shadow-lg"
                style={{ backgroundColor: accentColor }}
              >
                Reserve Your Suite <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <BookingSearchBar initialHotelId={hotel?.id} />
        </div>
      </section>

      {/* 2. Architectural Heritage & Palace Distinctions */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <div className="text-xs tracking-[0.18em] uppercase text-[#542B32] font-semibold">
                The Flagship Residence
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#1C1917] leading-tight">
                {hotel?.cms?.aboutHeading || 'A Living Palace Since 1835'}
              </h2>
              <p className="text-base text-[#44403C] leading-relaxed">
                {hotel?.cms?.aboutCopy || hotel?.description}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-5 text-xs text-[#6B655C]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#B6914F]" />
                  {hotel?.address}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#B6914F]" />
                  Check-in {hotel?.checkInTime} · Check-out {hotel?.checkOutTime}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-6 border-t border-[#E6DEC8]">
              {[
                { val: '47 Acres', label: 'Mughal Gardens' },
                { val: '20 Suites', label: 'Private Chambers' },
                { val: `${hotel?.guestRating || 4.9} / 5`, label: `${hotel?.reviewCount || 428} Reviews` },
                { val: '24-Hour', label: 'Butler Craft' },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="font-serif text-2xl text-[#542B32] tabular-nums">{stat.val}</div>
                  <div className="text-xs text-[#6B655C] mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="aspect-[3/4] lg:h-full rounded-xl overflow-hidden border border-[#E6DEC8]">
              <SafeImage
                src={IMAGES.suiteInterior}
                alt="Palace Suite Interior"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="aspect-[3/4] lg:h-full rounded-xl overflow-hidden border border-[#E6DEC8]">
              <SafeImage
                src={IMAGES.fineDining}
                alt="Suvarna Mahal Dining"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Signature Suites & Palace Chambers */}
      <section className="bg-[#F3EFE7]/75 border-y border-[#E6DEC8] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <div className="text-xs tracking-[0.18em] uppercase text-[#542B32] font-semibold mb-2">
                Accommodations
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1917]">
                Suites &amp; Palace Chambers
              </h2>
            </div>
            <Link
              to="/hotels"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#542B32] hover:underline"
            >
              Compare All Suites <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {categories.map((cat) => (
              <article
                key={cat.id}
                className="group bg-white border border-[#E6DEC8] rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1"
              >
                <div>
                  <div className="aspect-[4/3] overflow-hidden">
                    <SafeImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      fallbackTitle={cat.name}
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="text-xs text-[#6B655C] tabular-nums">
                      {cat.sizeSqFt} sq ft · {cat.bedType}
                    </div>
                    <h3 className="font-serif text-2xl text-[#1C1917]">{cat.name}</h3>
                    <p className="text-xs text-[#44403C] leading-relaxed line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-4 border-t border-[#EFECE4] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-[#78716C]">Nightly Tariff</div>
                    <div className="font-serif text-xl text-[#542B32] tabular-nums">
                      {formatINR(cat.basePrice)}
                    </div>
                  </div>
                  <Link
                    to={`/rooms/${hotel?.slug}/${cat.id}`}
                    className="px-3.5 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                  >
                    View Suite
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Gastronomy, Ayurveda & Bespoke Experiences */}
      <section className="bg-[#173F35] text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs tracking-[0.18em] uppercase text-[#E7CFA0] font-semibold">
                Within the Palace Walls
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl">
                Gastronomy, Ayurveda &amp; Royal Traditions
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                From heirloom Rajputana banquets at Suvarna Mahal to restorative Dosha rituals at Kaya Kalp Royal Spa and private historian walks through Jaipur’s Pink City.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#E7CFA0]">
              <ShieldCheck className="w-4 h-4" />
              <span>All reservations bookable directly with your suite</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="bg-[#1D4B3F] border border-white/12 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage src={IMAGES.fineDining} alt="Suvarna Mahal" className="w-full h-full object-cover" />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#E7CFA0]">
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Suvarna Mahal &amp; Verandah</span>
                  </div>
                  <h3 className="font-serif text-2xl">Candlelit Darbar Dining</h3>
                  <p className="text-sm text-white/80 leading-relaxed">
                    Heirloom Rajasthani tasting menus, frontier grills, and afternoon Darjeeling tea beneath carved sandstone arches.
                  </p>
                </div>
                <Link to="/dining" className="text-xs font-semibold text-[#E7CFA0] hover:underline pt-2 inline-block">
                  Explore Menus &amp; Venues →
                </Link>
              </div>
            </div>

            <div className="bg-[#1D4B3F] border border-white/12 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage src={IMAGES.spaSanctuary} alt="Kaya Kalp Royal Spa" className="w-full h-full object-cover" />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#E7CFA0]">
                    <Flower2 className="w-3.5 h-3.5" />
                    <span>Kaya Kalp Royal Spa</span>
                  </div>
                  <h3 className="font-serif text-2xl">Ayurvedic Wellness Sanctuary</h3>
                  <p className="text-sm text-white/80 leading-relaxed">
                    Two-therapist Abhyanga oil rituals, bespoke Dosha consultations, and heated courtyard plunge pavilions.
                  </p>
                </div>
                <Link to="/experiences" className="text-xs font-semibold text-[#E7CFA0] hover:underline pt-2 inline-block">
                  Discover Spa Rituals →
                </Link>
              </div>
            </div>

            <div className="bg-[#1D4B3F] border border-white/12 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage src={IMAGES.jaipurHero} alt="Jaipur Heritage Walks" className="w-full h-full object-cover" />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#E7CFA0]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Concierge Curations</span>
                  </div>
                  <h3 className="font-serif text-2xl">Amber Fort &amp; Pink City Trails</h3>
                  <p className="text-sm text-white/80 leading-relaxed">
                    Vintage Rolls-Royce arrivals, private historian walks, and twilight excursions across Jaipur’s royal monuments.
                  </p>
                </div>
                <Link to="/destinations" className="text-xs font-semibold text-[#E7CFA0] hover:underline pt-2 inline-block">
                  View Jaipur Guide →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Direct Privileges & Offers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-xs tracking-[0.18em] uppercase text-[#542B32] font-semibold mb-2">
              Direct Privileges
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1917]">
              Seasonal Offers &amp; Invitations
            </h2>
          </div>
          <Link to="/offers" className="text-sm font-medium text-[#542B32] hover:underline">
            View All Privileges
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {activeCoupons.map((cpn) => (
            <div
              key={cpn.id}
              className="bg-white border border-[#E6DEC8] rounded-xl p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#542B32]">
                  {cpn.discountType === 'Percentage'
                    ? `${cpn.discountValue}% Privilege`
                    : `${formatINR(cpn.discountValue)} Instant Credit`}
                  {' · '}Min stay {formatINR(cpn.minBookingAmount)}
                </div>
                <h3 className="font-serif text-2xl text-[#1C1917]">{cpn.title}</h3>
                <p className="text-xs text-[#57534E]">
                  Valid until {cpn.expiryDate}. Apply directly during reservation checkout.
                </p>
              </div>
              <div className="pt-4 border-t border-[#EFECE4] flex items-center justify-between gap-3">
                <code className="px-3 py-1.5 bg-[#FAF8F4] border border-[#E6DEC8] rounded font-mono text-xs font-semibold text-[#542B32]">
                  {cpn.code}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyCoupon(cpn.code)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#542B32] hover:underline cursor-pointer"
                >
                  {copiedCode === cpn.code ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copied
                    </>
                  ) : (
                    'Copy Code'
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Guest Reflections & Visual Chronicles */}
      <section className="bg-[#F3EFE7]/75 border-t border-[#E6DEC8] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div>
            <div className="text-xs tracking-[0.18em] uppercase text-[#542B32] font-semibold mb-2">
              Guest Reflections
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1917] mb-8">
              Notes from Our Patrons
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(state.reviews || []).slice(0, 3).map((rev) => (
                <blockquote
                  key={rev.id}
                  className="bg-white border border-[#E6DEC8] rounded-xl p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1 text-[#C4A46A]">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#C4A46A]" />
                      ))}
                    </div>
                    <h3 className="font-serif text-lg text-[#1C1917]">{rev.title}</h3>
                    <p className="text-sm text-[#44403C] leading-relaxed">“{rev.comment}”</p>
                  </div>
                  <footer className="pt-3 border-t border-[#EFECE4] text-xs text-[#6B655C]">
                    <span className="font-semibold text-[#1C1917]">{rev.guestName}</span> · {hotel?.name}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-end justify-between mb-6">
              <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1917]">Palace Chronicles</h2>
              <Link to="/gallery" className="text-sm font-medium text-[#542B32] hover:underline">
                Open Full Gallery
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {(state.galleryItems || []).slice(0, 6).map((item, idx) => (
                <Link
                  key={idx}
                  to="/gallery"
                  className="aspect-square rounded-xl overflow-hidden border border-[#E6DEC8] group"
                >
                  <SafeImage
                    src={item.url}
                    alt={item.caption}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
