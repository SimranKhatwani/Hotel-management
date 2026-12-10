import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, ChevronDown, Utensils, Sparkles, Tag, Compass, Clock } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import { Modal } from '../../components/common/Modal';
import TableReservationModal from '../../components/common/TableReservationModal';
import WebsiteContentLink from '../../components/common/WebsiteContentLink';
import { usePublicWebsiteContent } from '../../services/usePublicWebsiteContent';
import { websiteImageUrl } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';
import { HOTEL_GALLERY_DEFAULTS, IMAGES } from '../../data/assets';

function useCurrentHotelContent() {
  const { hotel: selectedHotel } = useOutletContext();
  const { state } = useHotelSaaS();
  const hotel = selectedHotel || state.hotels.find((entry) => entry.status === 'Active') || state.hotels[0];
  return { hotel, ...usePublicWebsiteContent(hotel?.id) };
}

function ContentStatus({ loading, error, empty, children }) {
  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (loading) return <p className="text-sm text-[#57534E]">Loading hotel content…</p>;
  if (empty) return <p className="text-sm text-[#57534E]">No published content is available yet.</p>;
  return children;
}

export function AboutPage() {
  const { hotel, items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === 'about');

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="space-y-4">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            {page?.category || 'About the hotel'}
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#1C1917] leading-tight">
            {page?.heading || page?.title || hotel?.name}
          </h1>
          <p className="text-base text-[#57534E] leading-relaxed">
            {page?.description || page?.shortDescription}
          </p>
        </div>

        <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#E6DEC8] shadow-sm">
          <SafeImage
            src={websiteImageUrl(page?.coverImage || hotel?.heroImage || IMAGES.jaipurHero)}
            alt={page?.title || hotel?.name || ''}
            className="w-full h-full object-cover"
          />
        </div>
        <ContentStatus loading={loading} error={error} empty={!page}>
          {page?.contentBlocks?.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {page.contentBlocks.map((item, index) => (
              <div key={`${item.heading}-${index}`} className="bg-white border border-[#E6DEC8] rounded-xl p-6 space-y-2.5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
                {item.image && <SafeImage src={websiteImageUrl(item.image)} alt={item.heading} className="w-full aspect-[4/3] rounded object-cover" />}
                <h2 className="font-serif text-xl text-[#542B32]">{item.heading || `0${index + 1}`}</h2>
                <p className="text-sm text-[#57534E] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
          )}
        </ContentStatus>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { showToast } = useHotelSaaS();
  const { hotel, items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === 'contact');
  const dining = items.filter((item) => item.type === 'DINING');
  const concierge = items.filter((item) => item.type === 'EXPERIENCE' || item.type === 'SPA');
  const [form, setForm] = useState({ name: '', email: '', department: 'Reservations & Front Desk', message: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    showToast('Your concierge inquiry has been received. Our desk responds within 2 hours.');
    setForm({ name: '', email: '', department: 'Reservations & Front Desk', message: '' });
  };

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
              {page?.category || 'Guest care'}
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917] mt-1">{page?.heading || page?.title || 'Contact'}</h1>
            <p className="text-sm text-[#57534E] mt-3 leading-relaxed">
              {page?.description || page?.shortDescription}
            </p>
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {loading && <p className="text-sm text-[#57534E]">Loading hotel contact content…</p>}
          {hotel && (
            <div className="bg-white border border-[#E6DEC8] rounded-xl p-6 space-y-3.5 text-sm shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="font-serif text-xl text-[#542B32]">{hotel.name}</div>
              <div className="flex items-start gap-2.5 text-xs text-[#57534E]">
                <MapPin className="w-4 h-4 text-[#C4A46A] shrink-0 mt-0.5" />
                <span>{page?.location || hotel.address}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#57534E] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#C4A46A]" /> {page?.contact || hotel.phone}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#C4A46A]" /> {hotel.email}
                </span>
              </div>
              <div className="pt-3 border-t border-[#E6DEC8] flex justify-between text-xs text-[#57534E]">
                <span>Check-in: {hotel.checkInTime}</span>
                <span>Check-out: {hotel.checkOutTime}</span>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E6DEC8] rounded-xl p-8 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <h2 className="font-serif text-2xl text-[#1C1917] mb-6">Send a Concierge Inquiry</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1C1917]/80 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2.5 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1917]/80 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2.5 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1917]/80 mb-1">Palace Department</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2.5 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              >
                <option>Reservations &amp; Front Desk</option>
                {concierge.map((item) => <option key={item._id}>{item.title}</option>)}
                {dining.map((item) => <option key={item._id}>{item.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1917]/80 mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full px-3 py-2.5 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Submit Inquiry
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function DestinationsPage() {
  const { hotel, items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === 'destinations');
  const experiences = items.filter((item) => item.type === 'EXPERIENCE');

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
              {page?.category || hotel?.city}
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917] mt-1">
              {page?.heading || page?.title || 'Experiences & Activities'}
            </h1>
            <p className="text-sm text-[#57534E] mt-2 max-w-2xl">
              {page?.description || page?.shortDescription}
            </p>
          </div>
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg shrink-0"
          >
            <Compass className="w-4 h-4 text-[#E7CFA0]" />
            {page?.ctaLabel || 'Plan Your Stay'}
          </Link>
        </div>

        <ContentStatus loading={loading} error={error} empty={!experiences.length}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {experiences.map((item) => (
            <div key={item._id} className="bg-white border border-[#E6DEC8] rounded-xl overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage src={websiteImageUrl(item.coverImage)} alt={item.title} className="w-full h-full object-cover" />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-xs text-[#8A6A33] font-semibold">{item.category || item.availability}</div>
                  <h2 className="font-serif text-2xl text-[#1C1917]">{item.title}</h2>
                  <p className="text-sm text-[#57534E] leading-relaxed">{item.shortDescription || item.description}</p>
                </div>
                <WebsiteContentLink
                  content={item}
                  defaultTo="/experiences"
                  className="inline-block text-center py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg"
                >
                  {item.ctaLabel || 'Explore Activity'}
                </WebsiteContentLink>
              </div>
            </div>
          ))}
          </div>
        </ContentStatus>
        {!loading && !error && !experiences.length && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(hotel?.gallery?.length ? hotel.gallery : HOTEL_GALLERY_DEFAULTS.map((item) => item.url))
              .slice(0, 3)
              .map((url, index) => (
                <div key={`${url}-${index}`} className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DEC8]">
                  <SafeImage src={websiteImageUrl(url)} alt="Hotel photo" className="w-full h-full object-cover" />
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function OffersPage() {
  const { items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === 'offers');
  const offers = items.filter((item) => item.type === 'OFFER');

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            {page?.category || 'Offers & Promotions'}
          </div>
          <h1 className="font-serif text-4xl text-[#1C1917] mt-1">{page?.heading || page?.title || 'Offers & Promotions'}</h1>
          <p className="text-sm text-[#57534E] mt-2">{page?.description || page?.shortDescription}</p>
        </div>
        <ContentStatus loading={loading} error={error} empty={!offers.length}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {offers.map((offer) => (
              <article key={offer._id} className="bg-white border border-[#E6DEC8] rounded-xl overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
                {offer.coverImage && <div className="aspect-[16/9] overflow-hidden"><SafeImage src={websiteImageUrl(offer.coverImage)} alt={offer.title} className="w-full h-full object-cover" /></div>}
                <div className="p-6 flex flex-col justify-between space-y-5 flex-1">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#173F35] font-semibold"><Tag className="w-3.5 h-3.5" /><span>{offer.category || 'Hotel Offer'}</span></div>
                    <h2 className="font-serif text-2xl text-[#1C1917]">{offer.title}</h2>
                    <p className="text-sm text-[#57534E]">{offer.shortDescription || offer.description}</p>
                    {offer.validUntil && <div className="text-xs text-[#78716C] tabular-nums">Valid through {new Date(offer.validUntil).toLocaleDateString()}</div>}
                    {offer.terms && <p className="text-xs text-[#78716C]">{offer.terms}</p>}
                  </div>
                  <WebsiteContentLink content={offer} defaultTo="/booking" className="inline-flex justify-center px-4 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg">
                    {offer.ctaLabel || 'View Offer'}
                  </WebsiteContentLink>
                </div>
              </article>
            ))}
          </div>
        </ContentStatus>
      </div>
    </div>
  );
}

export function ExperiencesPage({ spaOnly = false }) {
  const { hotel, items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === (spaOnly ? 'spa' : 'experiences'));
  const experiences = items.filter((item) =>
    spaOnly ? item.type === 'SPA' : item.type === 'EXPERIENCE' || item.type === 'SPA'
  );
  const hero = experiences.find((item) => item.coverImage);
  const fallbackTitle = spaOnly ? 'Spa & Wellness' : 'Experiences & Wellness';

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#173F35] font-semibold">
              {page?.category || fallbackTitle}
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#1C1917] leading-tight">
              {page?.heading || page?.title || fallbackTitle}
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              {page?.description || page?.shortDescription}
            </p>
          </div>
          <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E6DEC8]">
            <SafeImage src={websiteImageUrl(page?.coverImage || hero?.coverImage || hotel?.gallery?.[0] || IMAGES.spaSanctuary)} alt={page?.title || hero?.title || hotel?.name || ''} className="w-full h-full object-cover" />
          </div>
        </div>

        <ContentStatus loading={loading} error={error} empty={!experiences.length}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {experiences.map((item) => (
              <article key={item._id} className="bg-white border border-[#E6DEC8] rounded-xl p-6 flex flex-col justify-between space-y-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
                {item.coverImage && <SafeImage src={websiteImageUrl(item.coverImage)} alt={item.title} className="w-full aspect-[4/3] rounded-lg object-cover" />}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#542B32] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{item.category || item.type}</span>
                  </div>
                  <h2 className="font-serif text-xl text-[#1C1917]">{item.title}</h2>
                  <p className="text-xs text-[#57534E] leading-relaxed">{item.shortDescription || item.description}</p>
                  {item.openingHours && <p className="text-xs text-[#78716C]">Hours: {item.openingHours}</p>}
                  {item.availability && <p className="text-xs text-[#78716C]">{item.availability}</p>}
                  {item.durationMinutes && <p className="text-xs text-[#78716C]">{item.durationMinutes} minutes</p>}
                  {item.facilities?.length > 0 && <p className="text-xs text-[#78716C]">{item.facilities.join(' · ')}</p>}
                  {item.treatments?.length > 0 && (
                    <ul className="space-y-1 border-t border-[#E6DEC8] pt-3">
                      {item.treatments.map((treatment, index) => (
                        <li key={`${treatment.name}-${index}`} className="text-xs text-[#57534E]">
                          <span className="font-medium">{treatment.name}</span>
                          {treatment.description && ` — ${treatment.description}`}
                          {treatment.durationMinutes && ` · ${treatment.durationMinutes} min`}
                          {treatment.price != null && ` · ${formatINR(treatment.price)}`}
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.packages?.length > 0 && (
                    <ul className="space-y-1 border-t border-[#E6DEC8] pt-3">
                      {item.packages.map((pkg, index) => (
                        <li key={`${pkg.name}-${index}`} className="text-xs text-[#57534E]">
                          <span className="font-medium">{pkg.name}</span>
                          {pkg.description && ` — ${pkg.description}`}
                          {pkg.durationMinutes && ` · ${pkg.durationMinutes} min`}
                          {pkg.price != null && ` · ${formatINR(pkg.price)}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="pt-3 border-t border-[#E6DEC8] flex items-center justify-between gap-3">
                  <span className="font-serif text-lg text-[#542B32] tabular-nums">
                    {item.pricingType === 'FIXED' && item.price != null ? formatINR(item.price) : 'Enquiry'}
                  </span>
                  <WebsiteContentLink content={item} defaultTo="/contact" className="text-xs font-semibold text-[#173F35] hover:underline">
                    {item.ctaLabel || 'Enquire'}
                  </WebsiteContentLink>
                </div>
              </article>
            ))}
          </div>
        </ContentStatus>
      </div>
    </div>
  );
}

export function DiningPage() {
  const { hotel, items, loading, error } = useCurrentHotelContent();
  const [reserveVenue, setReserveVenue] = useState(null);
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === 'dining');
  const restaurants = items.filter((item) => item.type === 'DINING');
  const isSingleVenue = restaurants.length === 1;
  const gridClass =
    restaurants.length === 1
      ? 'max-w-5xl mx-auto grid grid-cols-1 gap-8'
      : restaurants.length === 2
        ? 'max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8'
        : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7';

  return (
    <div className="bg-[#FBF9F5] py-14 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#8A6A33] font-semibold">
            {page?.category || `${hotel?.name || 'Royal Heritage'} · Culinary`}
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#1C1917] leading-tight">
            {page?.heading || page?.title || 'Dining & Restaurants'}
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            {page?.description ||
              page?.shortDescription ||
              'Heirloom palace recipes, artisan courtyard breakfasts, sunlit afternoon high teas, and open-air evening grills crafted from regional ingredients.'}
          </p>
        </div>

        <ContentStatus loading={loading} error={error} empty={!restaurants.length}>
          <div className={gridClass}>
            {restaurants.map((restaurant) => (
              <article
                key={restaurant._id}
                className={`bg-white border border-[#E6DEC8] rounded-2xl overflow-hidden shadow-[0_6px_24px_rgba(24,21,18,0.05)] flex flex-col ${
                  isSingleVenue ? 'lg:grid lg:grid-cols-12' : ''
                }`}
              >
                {restaurant.coverImage && (
                  <div
                    className={`relative overflow-hidden ${
                      isSingleVenue ? 'lg:col-span-5 aspect-[16/10] lg:aspect-auto lg:h-full' : 'aspect-[16/10]'
                    }`}
                  >
                    <SafeImage
                      src={websiteImageUrl(restaurant.coverImage)}
                      alt={restaurant.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#16120F]/55 via-transparent to-transparent" />
                    <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1C1917]/75 backdrop-blur-sm text-[10px] uppercase tracking-[0.16em] font-semibold text-[#E7CFA0]">
                      <Utensils className="w-3 h-3" />
                      <span>{restaurant.category || 'Fine Dining'}</span>
                    </div>
                  </div>
                )}

                <div className={`p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5 ${isSingleVenue ? 'lg:col-span-7' : ''}`}>
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      {!restaurant.coverImage && (
                        <div className="text-[11px] text-[#8A6A33] font-semibold uppercase tracking-[0.18em]">
                          {restaurant.category || 'Fine Dining'}
                        </div>
                      )}
                      {restaurant.subtitle && (
                        <div className="text-[11px] uppercase tracking-[0.16em] text-[#8A6A33] font-semibold">
                          {restaurant.subtitle}
                        </div>
                      )}
                      <h2 className="font-serif text-2xl sm:text-[26px] text-[#1C1917] leading-snug">
                        {restaurant.title}
                      </h2>
                      {restaurant.cuisineType && (
                        <p className="text-xs font-semibold text-[#542B32] tracking-wide">
                          {restaurant.cuisineType}
                        </p>
                      )}
                    </div>

                    <p className="text-sm text-[#57534E] leading-relaxed">
                      {restaurant.description || restaurant.shortDescription}
                    </p>

                    {(restaurant.openingHours || restaurant.location || restaurant.contact) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#FBF9F5] border border-[#E6DEC8]/90 rounded-xl p-3.5 text-xs text-[#57534E]">
                        {restaurant.openingHours && (
                          <div className="flex items-start gap-2">
                            <Clock className="w-3.5 h-3.5 text-[#8A6A33] shrink-0 mt-0.5" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-[#78716C] font-semibold">Hours</div>
                              <div className="text-[#1C1917] font-medium">{restaurant.openingHours}</div>
                            </div>
                          </div>
                        )}
                        {restaurant.location && (
                          <div className="flex items-start gap-2">
                            <MapPin className="w-3.5 h-3.5 text-[#8A6A33] shrink-0 mt-0.5" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-[#78716C] font-semibold">Venue</div>
                              <div className="text-[#1C1917] font-medium">{restaurant.location}</div>
                            </div>
                          </div>
                        )}
                        {restaurant.contact && (
                          <div className="flex items-start gap-2 sm:col-span-2">
                            <Phone className="w-3.5 h-3.5 text-[#8A6A33] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-[#78716C] font-semibold mr-1.5">Table Desk:</span>
                              <span className="text-[#1C1917] font-medium">{restaurant.contact}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {restaurant.facilities?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {restaurant.facilities.map((facility, idx) => (
                          <span
                            key={`${restaurant._id}-fac-${idx}`}
                            className="px-2.5 py-1 rounded-full bg-[#FBF9F5] border border-[#E6DEC8] text-[11px] font-medium text-[#57534E]"
                          >
                            {facility}
                          </span>
                        ))}
                      </div>
                    )}

                    {restaurant.menuInformation && (
                      <div className="bg-[#F8F4EC] border border-[#E6DEC8] rounded-xl p-3.5 space-y-1">
                        <div className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8A6A33]">
                          Chef&apos;s Signature Highlights
                        </div>
                        <p className="text-xs text-[#44403C] leading-relaxed">
                          {restaurant.menuInformation}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#E6DEC8] flex flex-wrap items-center justify-between gap-3">
                    {restaurant.menuFileUrl ? (
                      <a
                        className="px-3.5 py-2 border border-[#E6DEC8] hover:border-[#8A6A33] text-xs font-semibold text-[#173F35] rounded-lg transition-colors"
                        href={restaurant.menuFileUrl.startsWith('/public/') ? websiteImageUrl(restaurant.menuFileUrl) : restaurant.menuFileUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View Menu
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#78716C]">Walk-ins &amp; suite dining welcome</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setReserveVenue(restaurant)}
                      className="inline-flex items-center justify-center px-4 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      {restaurant.ctaLabel && !restaurant.ctaLabel.toLowerCase().includes('explore')
                        ? restaurant.ctaLabel
                        : 'Reserve a Table'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </ContentStatus>

        <TableReservationModal
          open={Boolean(reserveVenue)}
          onClose={() => setReserveVenue(null)}
          hotel={hotel}
          venue={reserveVenue}
        />
      </div>
    </div>
  );
}

export function GalleryPage() {
  const { hotel, items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === 'gallery');
  const [cat, setCat] = useState('ALL');
  const [lightbox, setLightbox] = useState(null);

  const dedicatedGalleryItems = items
    .filter((item) => item.type === 'GALLERY')
    .flatMap((item) => [
      ...(item.coverImage ? [{ url: item.coverImage, caption: item.shortDescription || item.title, category: item.category || 'Hotel Gallery' }] : []),
      ...(item.galleryImages || []).map((url, index) => ({
        url,
        caption: item.shortDescription || `${item.title} ${index + 1}`,
        category: item.category || 'Hotel Gallery',
      })),
    ]);
  const publishedGalleryItems = items
    .filter((item) => item.type !== 'GALLERY' && item.type !== 'PATRON_NOTE')
    .flatMap((item) => [
      ...(item.coverImage ? [{ url: item.coverImage, caption: item.title, category: item.category || item.type }] : []),
      ...(item.galleryImages || []).map((url, index) => ({
        url,
        caption: `${item.title} ${index + 1}`,
        category: item.category || item.type,
      })),
    ]);
  const propertyGalleryItems = (hotel?.gallery || []).map((url, index) => ({
    url,
    caption: `Hotel photo ${index + 1}`,
    category: 'Hotel',
  }));
  const fallbackGalleryItems = HOTEL_GALLERY_DEFAULTS.map((item) => ({ ...item, category: 'Hotel' }));
  const seenGalleryUrls = new Set();
  const galleryItems = [...dedicatedGalleryItems, ...publishedGalleryItems, ...propertyGalleryItems, ...fallbackGalleryItems].filter((item) => {
    if (!item.url || seenGalleryUrls.has(item.url)) return false;
    seenGalleryUrls.add(item.url);
    return true;
  });
  const categories = ['ALL', ...Array.from(new Set(galleryItems.map((item) => item.category)))];
  const visible = galleryItems.filter((item) => cat === 'ALL' || item.category === cat);

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
              {page?.category || 'Hotel Gallery'}
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917] mt-1">{page?.heading || page?.title || 'Gallery'}</h1>
            <p className="text-sm text-[#57534E] mt-2">{page?.description || page?.shortDescription}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  cat === c
                    ? 'bg-[#542B32] text-white border-[#542B32]'
                    : 'bg-white text-[#1C1917] border-[#E6DEC8]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <ContentStatus loading={loading} error={error} empty={!visible.length}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setLightbox(item)}
              className="group text-left bg-white border border-[#E6DEC8] rounded-xl overflow-hidden cursor-pointer shadow-[0_1px_2px_rgba(24,21,18,0.03)]"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={websiteImageUrl(item.url)}
                  alt={item.caption}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4">
                <div className="text-xs text-[#8A6A33] font-medium">{item.category}</div>
                <div className="font-serif text-lg text-[#1C1917]">{item.caption}</div>
              </div>
            </button>
          ))}
          </div>
        </ContentStatus>
      </div>

      <Modal open={Boolean(lightbox)} onClose={() => setLightbox(null)} title={lightbox?.caption || ''} size="lg">
        {lightbox && (
          <SafeImage src={websiteImageUrl(lightbox.url)} alt={lightbox.caption} className="w-full rounded-lg object-cover max-h-[70vh]" />
        )}
      </Modal>
    </div>
  );
}

export function FaqPage() {
  const { items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === 'faq');
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = page?.contentBlocks || [];

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">{page?.category || 'Guest Information'}</div>
          <h1 className="font-serif text-4xl text-[#1C1917] mt-1">{page?.heading || page?.title || 'Frequently Asked Questions'}</h1>
          <p className="text-sm text-[#57534E] mt-2">{page?.description || page?.shortDescription}</p>
        </div>
        <ContentStatus loading={loading} error={error} empty={!page || !faqs.length}>
          <div className="space-y-3">
            {faqs.map((item, i) => (
              <div key={`${item.heading}-${i}`} className="bg-white border border-[#E6DEC8] rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenIdx(openIdx === i ? -1 : i)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left font-medium text-[#1C1917] cursor-pointer"
                >
                  <span>{item.heading}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${openIdx === i ? 'rotate-180' : ''}`} />
                </button>
                {openIdx === i && (
                  <div className="px-6 pb-5 text-sm text-[#57534E] leading-relaxed border-t border-[#E6DEC8] pt-3">
                    {item.body}
                  </div>
                )}
              </div>
            ))}
          </div>
        </ContentStatus>
      </div>
    </div>
  );
}

export function PolicyPage({ type }) {
  const { items, loading, error } = useCurrentHotelContent();
  const page = items.find((item) => item.type === 'PAGE' && item.pageKey === type);
  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 bg-white border border-[#E6DEC8] rounded-xl p-8 sm:p-10 space-y-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
          {page?.category || 'Hotel Information'}
        </div>
        <h1 className="font-serif text-4xl text-[#1C1917]">{page?.heading || page?.title}</h1>
        <ContentStatus loading={loading} error={error} empty={!page}>
          <div className="space-y-4 text-sm text-[#57534E] leading-relaxed">
            {page?.coverImage && <SafeImage src={websiteImageUrl(page.coverImage)} alt={page.title} className="w-full aspect-[16/9] rounded-lg object-cover" />}
            {page?.description && <p>{page.description}</p>}
            {(page?.contentBlocks || []).map((block, index) => (
              <section key={`${block.heading}-${index}`} className="space-y-1">
                {block.image && <SafeImage src={websiteImageUrl(block.image)} alt={block.heading} className="w-full aspect-[16/9] rounded-lg object-cover" />}
                {block.heading && <h2 className="font-semibold text-[#1C1917]">{block.heading}</h2>}
                <p>{block.body}</p>
              </section>
            ))}
          </div>
        </ContentStatus>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="bg-[#FBF9F5] min-h-[70vh] flex items-center justify-center px-4 py-20 text-center">
      <div className="space-y-4 max-w-md">
        <div className="font-serif text-6xl text-[#542B32]">404</div>
        <h1 className="font-serif text-3xl text-[#1C1917]">Page Not Found</h1>
        <p className="text-sm text-[#57534E]">
          The palace wing or route you requested could not be located.
        </p>
        <Link
          to="/hotels"
          className="inline-block px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
        >
          Browse Hotels
        </Link>
      </div>
    </div>
  );
}
