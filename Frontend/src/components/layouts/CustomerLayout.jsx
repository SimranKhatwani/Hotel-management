import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, Menu, X } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';

export default function CustomerLayout() {
  const { auth, state, subscribeNewsletter, clearAdminTabSession } = useHotelSaaS();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    clearAdminTabSession();
  }, [clearAdminTabSession]);

  const requestedPropertyId = new URLSearchParams(location.search).get('propertyId');
  const [preferredPropertyId, setPreferredPropertyId] = useState(() => {
    try {
      return window.sessionStorage.getItem('aurelia_public_property_id') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (requestedPropertyId) {
      setPreferredPropertyId(requestedPropertyId);
      try {
        window.sessionStorage.setItem('aurelia_public_property_id', requestedPropertyId);
      } catch {
        // The current URL still selects the property when storage is unavailable.
      }
    }
  }, [requestedPropertyId]);

  const pathSegments = location.pathname.split('/').filter(Boolean);
  const hotelFromPath = state.hotels.find((candidate) => pathSegments.includes(candidate.slug));
  const hotelFromPathId = hotelFromPath?.id;
  useEffect(() => {
    if (!hotelFromPathId) return;
    setPreferredPropertyId(hotelFromPathId);
    try {
      window.sessionStorage.setItem('aurelia_public_property_id', hotelFromPathId);
    } catch {
      // The matching route still identifies the property.
    }
  }, [hotelFromPathId]);

  const hotel =
    hotelFromPath ||
    state.hotels.find((candidate) => candidate.id === requestedPropertyId) ||
    state.hotels.find((candidate) => candidate.id === preferredPropertyId) ||
    state.hotels.find((candidate) => candidate.status === 'Active') ||
    state.hotels[0];
  const categories = state.roomCategories.filter((c) => c.tenantId === hotel?.id);

  const unreadCustomerNotifs = (state.customerNotifications || []).filter((n) => !n.read).length;

  const handleNewsletter = (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) return;
    subscribeNewsletter(newsletterEmail.trim());
    setNewsletterEmail('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#262522]">
      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E8E0D2] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8E0D2] bg-white hover:border-[#C4A46A] text-[11px] font-semibold text-[#542B32] whitespace-nowrap shrink-0"
              title="Back to Landing Page"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back</span>
            </Link>
            <Link
              to={hotel?.slug ? `/${hotel.slug}` : '/hotels'}
              className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#542B32] whitespace-nowrap truncate"
            >
              {hotel?.name || 'Hotel Website'}
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#262522]/80">
            <NavLink
              to="/hotels"
              className={({ isActive }) =>
                `hover:text-[#542B32] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#542B32] underline underline-offset-8 decoration-[#C4A46A]' : ''
                }`
              }
            >
              Suites
            </NavLink>
            <NavLink
              to="/dining"
              className={({ isActive }) =>
                `hover:text-[#542B32] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#542B32] underline underline-offset-8 decoration-[#C4A46A]' : ''
                }`
              }
            >
              Dining
            </NavLink>
            <NavLink
              to="/room-service"
              className={({ isActive }) =>
                `hover:text-[#542B32] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#542B32] underline underline-offset-8 decoration-[#C4A46A]' : ''
                }`
              }
            >
              Room Service
            </NavLink>
            <NavLink
              to="/offers"
              className={({ isActive }) =>
                `hover:text-[#542B32] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#542B32] underline underline-offset-8 decoration-[#C4A46A]' : ''
                }`
              }
            >
              Offers
            </NavLink>
            <NavLink
              to={auth.customerUser ? '/account' : '/auth/login'}
              className={({ isActive }) =>
                `hover:text-[#542B32] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#542B32] underline underline-offset-8 decoration-[#C4A46A]' : ''
                }`
              }
            >
              {auth.customerUser ? 'Account' : 'Sign In'}
            </NavLink>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {auth.customerUser && (
              <Link
                to="/account/notifications"
                className="relative p-2 rounded-lg text-[#542B32] hover:bg-[#EAE3D7]/60 transition-colors"
                aria-label="Customer Notifications"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCustomerNotifs > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCustomerNotifs > 9 ? '9+' : unreadCustomerNotifs}
                  </span>
                )}
              </Link>
            )}
            <button
              type="button"
              onClick={() => navigate('/booking')}
              className="hidden sm:inline-flex items-center px-5 py-2 bg-[#542B32] hover:bg-[#3f1f25] text-white text-xs font-medium tracking-wide rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reserve Stay
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2 rounded-lg text-[#262522] hover:bg-[#EAE3D7]"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#E8E0D2] bg-[#FBF9F5] px-4 py-4 space-y-2">
            {[
              { to: '/', label: '← Back to Landing Page' },
              { to: '/hotels', label: 'Suites & Chambers' },
              { to: '/dining', label: 'Fine Dining' },
              { to: '/room-service', label: 'Room Service' },
              { to: '/destinations', label: 'Jaipur Heritage' },
              { to: '/offers', label: 'Special Offers' },
              { to: '/gallery', label: 'Gallery' },
              { to: auth.customerUser ? '/account' : '/auth/login', label: auth.customerUser ? 'My Account' : 'Sign In' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2 px-3 rounded-lg text-sm font-medium text-[#262522] hover:bg-[#EAE3D7]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-[#E8E0D2] flex flex-col gap-2">
              <Link
                to="/booking"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center py-2.5 bg-[#542B32] text-white text-sm font-medium rounded-lg"
              >
                Reserve Stay
              </Link>
              <div className="flex justify-between text-xs text-[#262522]/70 pt-1">
                <Link to="/admin/login" onClick={() => setMobileOpen(false)} className="hover:text-[#542B32]">
                  Hotel Admin Console
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet context={{ hotel }} />
      </main>

      {/* Luxury Single-Property Footer */}
      <footer className="bg-[#181512] text-[#EAE3D7] border-t border-[#2E2924] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <div className="font-serif text-2xl text-white tracking-tight">
                {hotel?.name || 'Hotel Website'}
              </div>
              <p className="text-sm text-[#EAE3D7]/75 leading-relaxed max-w-sm">
                  {hotel?.description || hotel?.address}
              </p>
              <form onSubmit={handleNewsletter} className="pt-2 flex gap-2 max-w-sm">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Email for seasonal invitations"
                  className="flex-1 px-3 py-2 text-sm bg-[#26211D] border border-[#3E3730] rounded-lg text-white placeholder:text-[#EAE3D7]/45 focus:outline-none focus:border-[#C4A46A]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#C4A46A] hover:bg-[#b59355] text-[#181512] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Subscribe
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <div className="text-xs font-semibold tracking-wider text-[#C4A46A]">Accommodations</div>
              <ul className="space-y-2 text-sm text-[#EAE3D7]/80">
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      to={`/rooms/${hotel?.slug}/${cat.id}`}
                      className="hover:text-white transition-colors"
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <div className="text-xs font-semibold tracking-wider text-[#C4A46A]">The Palace</div>
              <ul className="space-y-2 text-sm text-[#EAE3D7]/80">
                <li><Link to="/destinations" className="hover:text-white">Jaipur Heritage</Link></li>
                <li><Link to="/dining" className="hover:text-white">Fine Dining</Link></li>
                <li><Link to="/offers" className="hover:text-white">Special Offers</Link></li>
                <li><Link to="/gallery" className="hover:text-white">Gallery</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <div className="text-xs font-semibold tracking-wider text-[#C4A46A]">Guest Care</div>
              <ul className="space-y-2 text-sm text-[#EAE3D7]/80">
                <li><Link to="/about" className="hover:text-white">About the Hotel</Link></li>
                <li><Link to="/contact" className="hover:text-white">Contact Concierge</Link></li>
                <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
                <li><Link to="/cancellation-policy" className="hover:text-white">Cancellation Policy</Link></li>
                <li><Link to="/privacy-policy" className="hover:text-white">Privacy &amp; Terms</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <div className="text-xs font-semibold tracking-wider text-[#C4A46A]">Accounts</div>
              <ul className="space-y-2 text-sm text-[#EAE3D7]/80">
                <li>
                  <Link to={auth.customerUser ? '/account' : '/auth/login'} className="hover:text-white">
                    {auth.customerUser ? 'Guest Account Portal' : 'Guest Sign In'}
                  </Link>
                </li>
                <li>
                  <Link to="/room-service" className="hover:text-white">
                    Room Service
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#2E2924] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#EAE3D7]/60">
            <span>© 2026 {hotel?.name || 'Hotel Website'} · Powered by WESTAYS Hospitality Cloud</span>
            <div className="flex items-center gap-5">
              <Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link>
              <Link to="/cancellation-policy" className="hover:text-white">Cancellation Policy</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
