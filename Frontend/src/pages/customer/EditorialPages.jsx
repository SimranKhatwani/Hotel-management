import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, ChevronDown, Utensils, Sparkles, Tag, Check, Compass } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import { Modal } from '../../components/common/Modal';
import { IMAGES } from '../../data/assets';
import { formatINR } from '../../utils/hotelLogic';

export function AboutPage() {
  const { state } = useHotelSaaS();
  const hotel = state.hotels[0];

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="space-y-4">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Our Heritage &amp; Architecture
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#1C1917] leading-tight">
            {hotel?.name || 'Royal Palace Jaipur'}: Preserving Rajputana Craftsmanship
          </h1>
          <p className="text-base text-[#57534E] leading-relaxed">
            Set amidst 47 acres of tranquil Mughal gardens in Jaipur, {hotel?.name || 'Royal Palace Jaipur'} preserves a serene architectural lineage of hand-carved rose sandstone, whispering fountains, and timeless courtly hospitality.
          </p>
        </div>

        <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#E6DEC8] shadow-sm">
          <SafeImage
            src={hotel?.heroImage || IMAGES.jaipurHero}
            alt="Royal Palace Jaipur Heritage Courtyard"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              num: '01. Architectural Fidelity',
              body: 'Every restoration works alongside regional master artisans in lime plaster, hand-carved sandstone jharokhas, and traditional frescoes.',
            },
            {
              num: '02. Intuitive Butler Craft',
              body: 'Anticipatory, unobtrusive 24-hour service trained in classical Indian Atithi Devo Bhava hospitality.',
            },
            {
              num: '03. Sustainable Stewardship',
              body: 'Solar-heated thermal baths, zero single-use plastics, and farm-to-palace organic provenance across every kitchen.',
            },
          ].map((item) => (
            <div key={item.num} className="bg-white border border-[#E6DEC8] rounded-xl p-6 space-y-2.5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <h2 className="font-serif text-xl text-[#542B32]">{item.num}</h2>
              <p className="text-sm text-[#57534E] leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { showToast, state } = useHotelSaaS();
  const hotel = state.hotels[0];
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
              24-Hour Concierge Desk
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917] mt-1">Contact {hotel?.name || 'Concierge'}</h1>
            <p className="text-sm text-[#57534E] mt-3 leading-relaxed">
              Reach our Jaipur palace concierge directly for suite preferences, airport limousine transfers, private dining, or royal celebrations.
            </p>
          </div>
          {hotel && (
            <div className="bg-white border border-[#E6DEC8] rounded-xl p-6 space-y-3.5 text-sm shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="font-serif text-xl text-[#542B32]">{hotel.name}</div>
              <div className="flex items-start gap-2.5 text-xs text-[#57534E]">
                <MapPin className="w-4 h-4 text-[#C4A46A] shrink-0 mt-0.5" />
                <span>{hotel.address}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#57534E] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#C4A46A]" /> {hotel.phone}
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
                <option>Concierge &amp; Heritage Walks</option>
                <option>Suvarna Mahal Fine Dining</option>
                <option>Royal Spa &amp; Wellness</option>
                <option>Weddings &amp; Private Banquets</option>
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
  const { state } = useHotelSaaS();
  const hotel = state.hotels[0];

  const jaipurLandmarks = [
    {
      title: 'Amber Fort & Maota Lake',
      distance: '18 mins by palace chauffeur',
      description: 'Sixteenth-century hilltop citadel crowned by the Sheesh Mahal mirror pavilion overlooking Maota Lake.',
      image: IMAGES.jaipurHero,
    },
    {
      title: 'City Palace & Jantar Mantar',
      distance: '12 mins from palace gates',
      description: 'Royal courtyard complex of Chandra Mahal, the Peacock Gate, and UNESCO astronomical instruments.',
      image: IMAGES.royalCourtyard,
    },
    {
      title: 'Hawa Mahal & Pink City Ateliers',
      distance: '14 mins private guided walk',
      description: 'Five-storey honeycomb facade of carved red and pink sandstone surrounded by centuries-old gem ateliers.',
      image: IMAGES.poolTerrace,
    },
  ];

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
              Jaipur, Rajasthan
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917] mt-1">
              The Pink City Heritage Guide
            </h1>
            <p className="text-sm text-[#57534E] mt-2 max-w-2xl">
              Curated royal monuments, private museum viewings, and artisan quarters minutes from {hotel?.name || 'Royal Palace Jaipur'}.
            </p>
          </div>
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg shrink-0"
          >
            <Compass className="w-4 h-4 text-[#E7CFA0]" />
            Reserve Your Jaipur Stay
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {jaipurLandmarks.map((spot) => (
            <div key={spot.title} className="bg-white border border-[#E6DEC8] rounded-xl overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage src={spot.image} alt={spot.title} className="w-full h-full object-cover" />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-xs text-[#8A6A33] font-semibold">{spot.distance}</div>
                  <h2 className="font-serif text-2xl text-[#1C1917]">{spot.title}</h2>
                  <p className="text-sm text-[#57534E] leading-relaxed">{spot.description}</p>
                </div>
                <Link
                  to="/experiences"
                  className="inline-block text-center py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg"
                >
                  Arrange Private Excursion
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function OffersPage() {
  const { state, showToast } = useHotelSaaS();
  const [copied, setCopied] = useState('');
  const hotel = state.hotels[0];
  const activeCoupons = state.coupons.filter((c) => c.active);

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Direct Palace Privileges
          </div>
          <h1 className="font-serif text-4xl text-[#1C1917] mt-1">Special Offers &amp; Packages</h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeCoupons.map((c) => (
            <div key={c.id} className="bg-white border border-[#E6DEC8] rounded-xl p-6 flex flex-col justify-between space-y-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-[#173F35] font-semibold">
                  <Tag className="w-3.5 h-3.5" />
                  <span>{hotel?.name || 'Royal Palace Jaipur'}</span>
                </div>
                <h2 className="font-serif text-2xl text-[#1C1917]">{c.title}</h2>
                <p className="text-sm text-[#57534E]">
                  {c.discountType === 'Percentage'
                    ? `Save ${c.discountValue}% (up to ${formatINR(c.maxDiscount)})`
                    : `Flat ${formatINR(c.discountValue)} instant savings`}{' '}
                  on bookings above {formatINR(c.minBookingAmount)}.
                </p>
                <div className="text-xs text-[#78716C] tabular-nums">Valid through {c.expiryDate}</div>
              </div>
              <div className="pt-4 border-t border-[#E6DEC8] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(c.code);
                    setCopied(c.code);
                    showToast(`Copied ${c.code}`);
                  }}
                  className="px-3 py-1.5 bg-[#FBF9F5] border border-[#E6DEC8] rounded-md font-mono text-xs font-semibold text-[#542B32] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied === c.code ? <Check className="w-3.5 h-3.5" /> : null}
                  {c.code}
                </button>
                <Link
                  to="/booking"
                  className="px-4 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg"
                >
                  Apply &amp; Book
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ExperiencesPage() {
  const { state } = useHotelSaaS();
  const hotel = state.hotels[0];

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#173F35] font-semibold">
              Spa, Wellness &amp; Cultural Journeys
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#1C1917] leading-tight">
              Experiences &amp; Ayurvedic Sanctuaries
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Reserve private historian palace walks, vintage limousine transfers, hot-air balloon flights over Amber, and classical Ayurvedic rituals at {hotel?.name || 'Royal Palace Jaipur'}.
            </p>
          </div>
          <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E6DEC8]">
            <SafeImage src={IMAGES.spaSanctuary} alt="Ayurvedic Spa" className="w-full h-full object-cover" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {state.services.filter((s) => s.available).map((srv) => (
            <div key={srv.id} className="bg-white border border-[#E6DEC8] rounded-xl p-6 flex flex-col justify-between space-y-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-[#542B32] font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{srv.category} · {hotel?.city || 'Jaipur'}</span>
                </div>
                <h2 className="font-serif text-xl text-[#1C1917]">{srv.name}</h2>
                <p className="text-xs text-[#57534E] leading-relaxed">{srv.description}</p>
              </div>
              <div className="pt-3 border-t border-[#E6DEC8] flex items-center justify-between">
                <span className="font-serif text-lg text-[#542B32] tabular-nums">{formatINR(srv.price)}</span>
                <Link
                  to={`/booking?hotelId=${srv.tenantId}`}
                  className="text-xs font-semibold text-[#173F35] hover:underline"
                >
                  Add to Stay →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DiningPage() {
  const { state } = useHotelSaaS();
  const hotel = state.hotels[0];
  const restaurants = hotel?.restaurants || [];

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E6DEC8]">
            <SafeImage src={IMAGES.fineDining} alt="Royal Fine Dining" className="w-full h-full object-cover" />
          </div>
          <div className="space-y-4">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
              Culinary Ateliers
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917]">Fine Dining &amp; Royal Kitchens</h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Savour centuries-old Rajputana court recipes alongside delicate continental plates across our gilded ballroom and colonnaded courtyard gardens at {hotel?.name || 'Royal Palace Jaipur'}.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {restaurants.map((r, i) => (
            <div key={i} className="bg-white border border-[#E6DEC8] rounded-xl p-6 space-y-3 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="text-xs text-[#8A6A33] font-semibold uppercase tracking-wider">
                {hotel?.name}
              </div>
              <div className="flex items-center gap-2 font-serif text-2xl text-[#1C1917]">
                <Utensils className="w-5 h-5 text-[#C4A46A]" />
                <span>{r.name}</span>
              </div>
              <p className="text-sm text-[#57534E]">{r.cuisine}</p>
              <div className="text-xs text-[#78716C] pt-2 border-t border-[#E6DEC8]">
                Service Hours: {r.timing}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GalleryPage() {
  const { state } = useHotelSaaS();
  const [cat, setCat] = useState('ALL');
  const [lightbox, setLightbox] = useState(null);

  const categories = ['ALL', ...Array.from(new Set(state.galleryItems.map((g) => g.category)))];
  const visible = state.galleryItems.filter((g) => cat === 'ALL' || g.category === cat);

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
              Visual Chronicles
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917] mt-1">Palace Gallery</h1>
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
                  src={item.url}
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
      </div>

      <Modal open={Boolean(lightbox)} onClose={() => setLightbox(null)} title={lightbox?.caption || ''} size="lg">
        {lightbox && (
          <SafeImage src={lightbox.url} alt={lightbox.caption} className="w-full rounded-lg object-cover max-h-[70vh]" />
        )}
      </Modal>
    </div>
  );
}

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = [
    {
      q: 'What are standard check-in and check-out times?',
      a: 'Check-in begins at 14:00 and check-out is at 12:00 noon. Early arrivals or late departures may be arranged subject to suite availability.',
    },
    {
      q: 'How are GST taxes calculated on room tariffs?',
      a: 'In compliance with Indian GST regulations, room tariffs above ₹7,500 per night attract 18% GST, while tariffs up to ₹7,500 attract 12% GST.',
    },
    {
      q: 'Can I apply promotional codes like WELCOME10 or LUXURY500?',
      a: 'Yes. Enter any active privilege code during Step 3 of Reservation Checkout to receive immediate tariff deductions before tax.',
    },
    {
      q: 'What is the cancellation and refund policy?',
      a: 'Most flexible reservations allow free cancellation up to 48 hours prior to arrival. Refunds are credited to the original payment method.',
    },
  ];

  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">Guest Care</div>
          <h1 className="font-serif text-4xl text-[#1C1917] mt-1">Frequently Asked Questions</h1>
        </div>
        <div className="space-y-3">
          {faqs.map((item, i) => (
            <div key={i} className="bg-white border border-[#E6DEC8] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(openIdx === i ? -1 : i)}
                className="w-full px-6 py-4 flex items-center justify-between text-left font-medium text-[#1C1917] cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${openIdx === i ? 'rotate-180' : ''}`} />
              </button>
              {openIdx === i && (
                <div className="px-6 pb-5 text-sm text-[#57534E] leading-relaxed border-t border-[#E6DEC8] pt-3">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PolicyPage({ type }) {
  const titles = {
    privacy: 'Privacy Policy',
    terms: 'Terms & Conditions',
    cancellation: 'Cancellation & Refund Policy',
  };
  return (
    <div className="bg-[#FBF9F5] py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 bg-white border border-[#E6DEC8] rounded-xl p-8 sm:p-10 space-y-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
          Legal &amp; Guest Policies
        </div>
        <h1 className="font-serif text-4xl text-[#1C1917]">{titles[type] || 'Guest Policy'}</h1>
        <div className="space-y-4 text-sm text-[#57534E] leading-relaxed">
          <p>
            Royal Palace Jaipur respects guest confidentiality and maintains strict data protection across all reservations, folios, and bespoke concierge requests.
          </p>
          <p>
            Standard flexible reservations may be modified or cancelled up to 48 hours prior to check-in without penalty. Within the window, one night’s room tariff plus applicable GST is retained.
          </p>
          <p>
            Valid government-issued photo identification (Passport for international guests; Passport, Aadhaar, or Driving License for Indian residents) is required at check-in.
          </p>
        </div>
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
          to="/"
          className="inline-block px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
