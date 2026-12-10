import React, { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Star,
  Utensils,
  Sparkles,
  MapPin,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import WebsiteContentLink from '../../components/common/WebsiteContentLink';
import BookingSearchBar from '../../components/common/BookingSearchBar';
import { usePublicWebsiteContent } from '../../services/usePublicWebsiteContent';
import { websiteImageUrl } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';
import { HOTEL_GALLERY_DEFAULTS, IMAGES } from '../../data/assets';
import { NotFoundPage } from './EditorialPages';

export default function HomePage() {
  const { state, loadPublicHotelBySlug } = useHotelSaaS();
  const { hotel: selectedHotel } = useOutletContext();
  const { slug } = useParams();
  const routeHotel = state.hotels.find((candidate) => candidate.slug === slug);
  const hotel = slug
    ? routeHotel
    : selectedHotel || state.hotels.find((h) => h.status === 'Active') || state.hotels[0];
  const [hotelLookupLoading, setHotelLookupLoading] = useState(false);
  const [hotelLookupError, setHotelLookupError] = useState('');
  const [lookupAttempt, setLookupAttempt] = useState(0);

  useEffect(() => {
    if (!slug || routeHotel || state.loadingPublic) return undefined;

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
  }, [loadPublicHotelBySlug, lookupAttempt, routeHotel, slug, state.loadingPublic]);

  const categories = state.roomCategories.filter((c) => c.tenantId === hotel?.id);
  const { items: websiteItems, loading: contentLoading, error: contentError } = usePublicWebsiteContent(hotel?.id);
  const banners = websiteItems.filter((item) => item.type === 'BANNER');
  const heroBanner = banners.find((item) =>
    ['hero', 'home hero', 'homepage hero'].includes((item.category || '').trim().toLowerCase())
  ) || banners[0];
  const secondaryBanners = banners.filter((item) => item._id !== heroBanner?._id);
  const offers = websiteItems.filter((item) => item.type === 'OFFER').slice(0, 3);
  const homepage = websiteItems.find((item) => item.type === 'PAGE' && item.pageKey === 'home');
  const featuredContent = websiteItems.filter((item) => item.type === 'DINING').slice(0, 3);
  const patronNotes = useMemo(() => {
    const cmsNotes = websiteItems
      .filter((item) => item.type === 'PATRON_NOTE')
      .map((item) => ({
        id: item._id,
        rating: Number(item.rating || 5),
        title: item.title,
        comment: item.shortDescription || item.description,
        guestName: item.patronName || item.subtitle || item.category || 'Verified Patron',
      }));
    return cmsNotes.length ? cmsNotes : (state.reviews || []);
  }, [websiteItems, state.reviews]);
  const galleryItems = useMemo(() => {
    const dedicatedGalleryImages = websiteItems
      .filter((item) => item.type === 'GALLERY')
      .flatMap((item) => [
        ...(item.coverImage ? [{ url: item.coverImage, caption: item.shortDescription || item.title, category: item.category || 'Hotel Gallery' }] : []),
        ...(item.galleryImages || []).map((url, index) => ({
          url,
          caption: item.shortDescription || `${item.title} ${index + 1}`,
          category: item.category || 'Hotel Gallery',
        })),
      ]);
    const publishedImages = websiteItems
      .filter((item) => item.type !== 'GALLERY' && item.type !== 'PATRON_NOTE')
      .flatMap((item) => [
        ...(item.coverImage ? [{ url: item.coverImage, caption: item.title, category: item.category || item.type }] : []),
        ...(item.galleryImages || []).map((url, index) => ({
          url,
          caption: `${item.title} ${index + 1}`,
          category: item.category || item.type,
        })),
      ]);
    const propertyImages = (hotel?.gallery || []).map((url, index) => ({
      url,
      caption: `Hotel photo ${index + 1}`,
      category: 'Hotel',
    }));
    const fallbackImages = (state.galleryItems?.length ? state.galleryItems : HOTEL_GALLERY_DEFAULTS).map((item) => ({
      ...item,
      category: 'Hotel',
    }));
    const uniqueImages = new Set();

    return [...dedicatedGalleryImages, ...publishedImages, ...propertyImages, ...fallbackImages].filter((item) => {
      if (!item.url || uniqueImages.has(item.url)) return false;
      uniqueImages.add(item.url);
      return true;
    });
  }, [websiteItems, hotel?.gallery, state.galleryItems]);

  const primaryColor = hotel?.cms?.primaryColor || '#542B32';
  const accentColor = hotel?.cms?.accentColor || '#C4A46A';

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

  return (
    <div className="bg-[#FBF9F5] text-[#262522]">
      {heroBanner?.subheading && (
        <div
          className="text-center py-2.5 px-4 text-xs font-medium text-white tracking-wide"
          style={{ backgroundColor: primaryColor }}
        >
          {heroBanner.subheading}
        </div>
      )}

      {/* 1. Full-Bleed Architectural Palace Hero */}
      <section className="relative min-h-[82vh] flex items-end pb-14 lg:pb-20 pt-24 overflow-hidden">
        <picture className="absolute inset-0 w-full h-full">
          {heroBanner?.mobileImage && <source media="(max-width: 767px)" srcSet={websiteImageUrl(heroBanner.mobileImage)} />}
          <SafeImage
            src={websiteImageUrl(heroBanner?.desktopImage || heroBanner?.coverImage || hotel?.heroImage || IMAGES.jaipurHero)}
            alt={hotel?.name || ''}
            className="w-full h-full object-cover"
            fallbackTitle={hotel?.name || ''}
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-t from-[#16120F]/92 via-[#16120F]/48 to-[#16120F]/20" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-xs tracking-[0.18em] uppercase font-medium text-[#E7CFA0]">
                <span>{[hotel?.city, hotel?.state].filter(Boolean).join(', ')}</span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[60px] text-white font-medium leading-[1.08] tracking-tight">
                {heroBanner?.heading || heroBanner?.title || hotel?.name}
              </h1>
              <p className="text-base sm:text-lg text-[#EAE3D7]/90 leading-relaxed max-w-2xl">
                {heroBanner?.description || hotel?.description}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <WebsiteContentLink
                content={heroBanner}
                defaultTo="/booking"
                className="inline-flex rounded-lg transition-colors text-[#181512] shadow-lg"
              >
                <span style={{ backgroundColor: accentColor }} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg">
                  {heroBanner?.ctaLabel || 'Reserve Your Suite'} <ArrowRight className="w-4 h-4" />
                </span>
              </WebsiteContentLink>
            </div>
          </div>

          <BookingSearchBar initialHotelId={hotel?.id} />
        </div>
      </section>

      {/* 2. Architectural Heritage & Palace Distinctions */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3.5">
              <div className="text-xs tracking-[0.2em] uppercase text-[#8A6A33] font-semibold">
                {homepage?.category || 'The Hotel'}
                {hotel?.city ? ` · ${hotel.city}` : ''}
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[44px] text-[#1C1917] leading-[1.12]">
                {homepage?.heading || hotel?.name}
              </h2>
              <p className="text-[15px] text-[#44403C] leading-relaxed">
                {homepage?.description && homepage.description.length > 45
                  ? homepage.description
                  : 'Hand-carved sandstone colonnades, tranquil reflection pools, and timeless Rajasthani hospitality come together—offering heritage suites, courtyard fine dining, and personalized concierge care.'}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-[#44403C]">
                {(hotel?.address || hotel?.city) && (
                  <span className="inline-flex items-center gap-1.5 bg-white border border-[#E6DEC8] rounded-lg px-3 py-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#B6914F] shrink-0" />
                    <span>{[hotel?.address, hotel?.city, hotel?.state].filter(Boolean).join(', ')}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#E6DEC8] rounded-lg px-3 py-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#B6914F] shrink-0" />
                  <span>Check-in {hotel?.checkInTime || '14:00'} · Check-out {hotel?.checkOutTime || '11:00'}</span>
                </span>
              </div>
            </div>

            {homepage?.contentBlocks?.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                {homepage.contentBlocks.slice(0, 4).map((block, index) => (
                  <div
                    key={`${block.heading}-${index}`}
                    className="bg-white border border-[#E6DEC8] rounded-xl p-4 shadow-[0_2px_10px_rgba(24,21,18,0.03)] space-y-1"
                  >
                    {block.image && (
                      <SafeImage src={websiteImageUrl(block.image)} alt="" className="w-full aspect-[4/3] object-cover rounded mb-2" />
                    )}
                    <div className="text-[10px] uppercase tracking-[0.16em] text-[#8A6A33] font-semibold">
                      0{index + 1} · Distinction
                    </div>
                    <div className="font-serif text-lg text-[#542B32] leading-snug">{block.heading}</div>
                    <div className="text-xs text-[#57534E] leading-relaxed">{block.body}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-4">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg transition-colors"
              >
                Reserve Your Stay <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#542B32] hover:underline"
              >
                Read Our Story <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#E6DEC8] shadow-sm relative">
              <SafeImage
                src={websiteImageUrl(hotel?.images?.[0] || IMAGES.jaipurHero)}
                alt={hotel?.name || ''}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#E6DEC8] shadow-sm relative sm:mt-6">
              <SafeImage
                src={websiteImageUrl(hotel?.images?.[1] || IMAGES.suiteInterior)}
                alt={hotel?.name || ''}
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

      {/* 4. Hotel Dining */}
      <section className="bg-[#173F35] text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs tracking-[0.18em] uppercase text-[#E7CFA0] font-semibold">
                Culinary Collection
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl">
                Dining &amp; Culinary
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                {`Discover signature dining rooms, royal afternoon teas, and courtyard flavours offered by ${hotel?.name || 'this hotel'}.`}
              </p>
            </div>
            <Link
              to="/dining"
              className="inline-flex items-center gap-2 text-xs text-[#E7CFA0] hover:underline font-semibold"
            >
              <Utensils className="w-4 h-4" />
              <span>View All Dining</span>
            </Link>
          </div>

          {contentError && <p role="alert" className="text-sm text-white/80">{contentError}</p>}
          {contentLoading ? (
            <p className="text-sm text-white/80">Loading dining venues…</p>
          ) : !featuredContent.length ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <Link
                to="/dining"
                className="relative aspect-[4/3] rounded-xl overflow-hidden border border-white/12 group"
              >
                <SafeImage src={IMAGES.fineDining} alt="Dining" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#16120F]/75 to-transparent" />
                <h3 className="absolute bottom-5 left-5 font-serif text-2xl">Fine Dining</h3>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {featuredContent.map((item) => (
                <article key={item._id} className="bg-[#1D4B3F] border border-white/12 rounded-xl overflow-hidden flex flex-col">
                  <div className="aspect-[4/3] overflow-hidden">
                    <SafeImage src={websiteImageUrl(item.coverImage || IMAGES.fineDining)} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#E7CFA0]">
                        <Utensils className="w-3.5 h-3.5" />
                        <span>{item.subtitle || item.category || 'Dining'}</span>
                      </div>
                      <h3 className="font-serif text-2xl">{item.title}</h3>
                      <p className="text-sm text-white/80 leading-relaxed">{item.shortDescription || item.description}</p>
                    </div>
                    <Link
                      to={`/dining?venue=${item._id}`}
                      className="text-xs font-semibold text-[#E7CFA0] hover:underline pt-2 inline-block"
                    >
                      Explore Dining →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Direct Privileges & Offers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-xs tracking-[0.18em] uppercase text-[#542B32] font-semibold mb-2">
              Offers &amp; Promotions
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1917]">
              {homepage?.subtitle || 'Current Offers'}
            </h2>
          </div>
          <Link to="/offers" className="text-sm font-medium text-[#542B32] hover:underline">
            View All Offers
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {contentError && <p role="alert" className="text-sm text-red-700">{contentError}</p>}
          {offers.map((offer) => (
            <div
              key={offer._id}
              className="bg-white border border-[#E6DEC8] rounded-xl p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#542B32]">{offer.category || 'Hotel Offer'}</div>
                <h3 className="font-serif text-2xl text-[#1C1917]">{offer.title}</h3>
                <p className="text-xs text-[#57534E]">{offer.shortDescription || offer.description}</p>
              </div>
              <div className="pt-4 border-t border-[#EFECE4] flex items-center justify-between gap-3">
                <span className="text-xs text-[#78716C]">{offer.validUntil ? `Valid through ${new Date(offer.validUntil).toLocaleDateString()}` : ''}</span>
                <WebsiteContentLink content={offer} defaultTo="/booking" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#542B32] hover:underline">
                  {offer.ctaLabel || 'View Offer'}
                </WebsiteContentLink>
              </div>
            </div>
          ))}
          {!contentLoading && !offers.length && <p className="text-sm text-[#57534E]">No published promotions are available right now.</p>}
        </div>
      </section>

      {secondaryBanners.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {secondaryBanners.map((banner) => (
            <article key={banner._id} className="relative min-h-64 rounded-xl overflow-hidden border border-[#E6DEC8] flex items-end">
              <picture className="absolute inset-0">
                {banner.mobileImage && <source media="(max-width: 767px)" srcSet={websiteImageUrl(banner.mobileImage)} />}
                <SafeImage
                  src={websiteImageUrl(banner.desktopImage || banner.coverImage)}
                  alt={banner.heading || banner.title}
                  className="w-full h-full object-cover"
                />
              </picture>
              <div className="absolute inset-0 bg-gradient-to-t from-[#16120F]/85 to-transparent" />
              <div className="relative p-6 text-white space-y-2">
                <h2 className="font-serif text-2xl">{banner.heading || banner.title}</h2>
                {banner.subheading && <p className="text-sm text-white/85">{banner.subheading}</p>}
                {banner.ctaLabel && (
                  <WebsiteContentLink content={banner} defaultTo="/" className="inline-block text-xs font-semibold text-[#E7CFA0] hover:underline">
                    {banner.ctaLabel}
                  </WebsiteContentLink>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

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
              {patronNotes.slice(0, 3).map((rev) => (
                <blockquote
                  key={rev.id}
                  className="bg-white border border-[#E6DEC8] rounded-xl p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1 text-[#C4A46A]">
                      {Array.from({ length: Math.min(5, Math.max(1, Number(rev.rating || 5))) }).map((_, i) => (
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
              <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1917]">Hotel Gallery</h2>
              <Link to="/gallery" className="text-sm font-medium text-[#542B32] hover:underline">
                Open Full Gallery
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {galleryItems.slice(0, 6).map((item, idx) => (
                <Link
                  key={`${item.url}-${idx}`}
                  to="/gallery"
                  className="aspect-square rounded-xl overflow-hidden border border-[#E6DEC8] group"
                >
                  <SafeImage
                    src={websiteImageUrl(item.url)}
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
