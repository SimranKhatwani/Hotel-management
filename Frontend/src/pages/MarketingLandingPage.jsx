import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart,
  BedDouble,
  Building2,
  CalendarCheck2,
  CreditCard,
  DoorOpen,
  ExternalLink,
  Globe,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useHotelSaaS } from '../context/HotelSaaSContext';
import { IMAGES } from '../data/assets';
import { websiteImageUrl } from '../services/hotelBackendApi';

const ADMIN_LOGIN_PATH = '/admin/login';
const STOREFRONT_FALLBACK_PATH = '/grand-heritage-jaipur';

const navigation = [
  { label: 'Key Features', href: '#features' },
  { label: 'Platform Preview', href: '#platform-preview' },
  { label: 'Multi-Property', href: '#properties' },
  { label: 'Security & RBAC', href: '#security' },
  { label: 'About', href: '#about' },
];

const features = [
  {
    icon: CalendarCheck2,
    title: 'Reservation & Booking Management',
    description: 'Manage reservations and each booking stage from one clear workspace.',
  },
  {
    icon: DoorOpen,
    title: 'Frontdesk Operations',
    description: 'Coordinate check-ins, checkouts, room allocation and guest handling.',
  },
  {
    icon: BedDouble,
    title: 'Rooms & Inventory',
    description: 'Track room categories, availability, rates and operating status.',
  },
  {
    icon: UserCheck,
    title: 'Guest Management',
    description: 'Keep guest profiles, preferences and booking history together.',
  },
  {
    icon: Wrench,
    title: 'Housekeeping & Maintenance',
    description: 'Assign cleaning tasks and coordinate maintenance requests.',
  },
  {
    icon: CreditCard,
    title: 'Payments & Financials',
    description: 'Manage payments, invoices, folios and financial records.',
  },
  {
    icon: Building2,
    title: 'Multi-Property Management',
    description: 'Oversee hotel branches through one tenant account.',
  },
  {
    icon: BarChart,
    title: 'Reports & Analytics',
    description: 'Review occupancy, revenue and operational performance.',
  },
  {
    icon: Globe,
    title: 'Website & Content Management',
    description: 'Manage hotel pages, dining, offers and banners.',
  },
];

const previews = [
  { label: 'Hotel Admin Dashboard', type: 'dashboard', description: 'A focused view of rooms, bookings and daily operations.' },
  { label: 'Booking Management', type: 'bookings', description: 'Follow reservations through their booking lifecycle.' },
  { label: 'Frontdesk', type: 'frontdesk', description: 'Coordinate arrivals, room assignment and guest service.' },
  { label: 'Housekeeping', type: 'housekeeping', description: 'Organize cleaning tasks and maintenance follow-up.' },
  { label: 'Multi-Property Workspace', type: 'properties', description: 'Keep branches and staff access under one tenant.' },
  { label: 'Customer Booking Website', type: 'storefront', description: 'Present your hotel and guide guests to book direct.' },
];

function StorefrontLink({ children, className = '', href = STOREFRONT_FALLBACK_PATH }) {
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  );
}

function Brand({ compact = false }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[#C4A46A]/45 bg-[#542B32] font-serif text-xl text-[#E7CFA0] shadow-sm">
        A
      </span>
      <span className="min-w-0">
        <span className="block font-serif text-lg font-semibold leading-tight tracking-tight text-[#542B32]">
          WESTAYS
        </span>
        {!compact && (
          <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#777064]">
            Hospitality Cloud
          </span>
        )}
        {!compact && (
          <span className="mt-0.5 block text-[9px] font-medium text-[#968B7B]">
            Hotel operations, unified.
          </span>
        )}
      </span>
    </span>
  );
}

function WorkspacePreview({ hotelName, heroImage }) {
  return (
    <div className="relative mx-auto w-full max-w-[620px]">
      <div className="absolute -left-7 top-12 h-32 w-32 rounded-full bg-[#D9C394]/25 blur-3xl" />
      <div className="absolute -right-5 bottom-8 h-36 w-36 rounded-full bg-[#A6B4A7]/30 blur-3xl" />
      <div className="relative overflow-hidden rounded-[1.4rem] border border-[#E6DFD3] bg-white shadow-[0_30px_90px_rgba(54,39,30,0.16)]">
        <div className="flex items-center justify-between border-b border-[#EEE9E0] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#542B32] text-[#E7CFA0]">
              <Building2 className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-xs font-semibold text-[#302B25]">WESTAYS workspace</span>
              <span className="block text-[10px] text-[#8B8377]">Illustrative interface preview</span>
            </span>
          </div>
          <span className="rounded-full border border-[#DED5C5] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#70685D]">
            Hotel operations
          </span>
        </div>

        <div className="grid min-h-[330px] grid-cols-[116px_1fr] sm:grid-cols-[150px_1fr]">
          <aside className="space-y-1 border-r border-[#EEE9E0] bg-[#FAF8F4] p-3 sm:p-4">
            {[
              ['Overview', true],
              ['Reservations', false],
              ['Frontdesk', false],
              ['Rooms', false],
              ['Housekeeping', false],
            ].map(([label, active]) => (
              <div
                key={label}
                className={`rounded-lg px-2 py-2 text-[10px] font-medium sm:px-2.5 ${
                  active ? 'bg-[#542B32] text-white' : 'text-[#777064]'
                }`}
              >
                {label}
              </div>
            ))}
          </aside>

          <div className="min-w-0 p-3 sm:p-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#A08A63]">Property workspace</p>
                <h2 className="mt-1 font-serif text-lg text-[#302B25] sm:text-xl">A considered view of your operations</h2>
              </div>
              <span className="hidden rounded-full bg-[#F4F0E7] px-2.5 py-1 text-[9px] font-medium text-[#746C60] sm:inline-flex">
                Connected modules
              </span>
            </div>

            <div className="relative h-36 overflow-hidden rounded-xl sm:h-40">
              <img src={websiteImageUrl(heroImage)} alt={`${hotelName} exterior`} className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#17120F]/75 via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 sm:p-4">
                <div>
                  <span className="block text-[9px] uppercase tracking-[0.16em] text-[#E7CFA0]">Demo property</span>
                  <span className="mt-1 block font-serif text-base text-white sm:text-lg">{hotelName}</span>
                </div>
                <span className="rounded-full border border-white/40 bg-black/15 px-2.5 py-1 text-[9px] text-white">
                  Property profile
                </span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                ['Bookings', CalendarCheck2],
                ['Rooms', BedDouble],
                ['Guest care', UserCheck],
              ].map(([label, Icon]) => (
                <div key={label} className="flex items-center gap-1.5 rounded-lg border border-[#EEE9E0] bg-white px-2 py-2 text-[9px] font-medium text-[#625B51] sm:gap-2 sm:px-2.5">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#9A7546]" />
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-5 right-4 hidden items-center gap-2 rounded-xl border border-[#E6DFD3] bg-white px-4 py-3 shadow-lg sm:flex">
        <ShieldCheck className="h-4 w-4 text-[#52715F]" />
        <span className="text-[10px] font-semibold text-[#49443C]">Built for hotel teams</span>
      </div>
    </div>
  );
}

function PreviewIllustration({ type, hotelName, heroImage }) {
  if (type === 'storefront') {
    return (
      <div className="relative h-full min-h-40 overflow-hidden rounded-xl">
        <img src={websiteImageUrl(heroImage)} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#17120F]/80 via-[#17120F]/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <span className="text-[9px] uppercase tracking-[0.16em] text-[#E7CFA0]">Live demo storefront</span>
          <span className="mt-1 block font-serif text-lg">{hotelName}</span>
          <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium">Explore the hotel <ArrowUpRight className="h-3 w-3" /></span>
        </div>
      </div>
    );
  }

  if (type === 'properties') {
    return (
      <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 rounded-xl bg-[#F7F4EE] p-4">
        <div className="flex items-center gap-2 rounded-lg border border-[#E7DFD3] bg-white px-3 py-2 text-[10px] font-semibold text-[#542B32]">
          <Building2 className="h-3.5 w-3.5" /> Tenant workspace
        </div>
        <div className="h-4 w-px bg-[#C4A46A]" />
        <div className="grid w-full grid-cols-3 gap-2">
          {['Branch 01', 'Branch 02', 'Branch 03'].map((branch) => (
            <div key={branch} className="rounded-lg border border-[#E7DFD3] bg-white px-2 py-2.5 text-center text-[9px] font-medium text-[#655D52]">
              <Building2 className="mx-auto mb-1 h-3.5 w-3.5 text-[#9A7546]" />
              {branch}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'frontdesk') {
    return (
      <div className="flex h-full min-h-40 items-center justify-center rounded-xl bg-[#F7F4EE] p-4">
        <div className="grid w-full grid-cols-3 gap-2">
          {[
            ['Arrival', 'Guest details'],
            ['Room', 'Assignment'],
            ['Welcome', 'Check-in'],
          ].map(([title, detail], index) => (
            <div key={title} className="relative rounded-lg border border-[#E7DFD3] bg-white p-3">
              <span className="mb-2 grid h-6 w-6 place-items-center rounded-full bg-[#F1E9D9] text-[10px] font-semibold text-[#805F36]">{index + 1}</span>
              <span className="block text-[10px] font-semibold text-[#39342E]">{title}</span>
              <span className="mt-1 block text-[9px] text-[#81796D]">{detail}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'housekeeping') {
    return (
      <div className="grid h-full min-h-40 grid-cols-3 gap-2 rounded-xl bg-[#F7F4EE] p-3">
        {['To do', 'In progress', 'Complete'].map((column, index) => (
          <div key={column} className="rounded-lg border border-[#E7DFD3] bg-white p-2">
            <span className="text-[9px] font-semibold text-[#6D655A]">{column}</span>
            <div className="mt-2 space-y-2">
              {[0, 1].map((row) => (
                <div key={row} className="rounded-md border border-[#EEE9E0] p-2">
                  <span className={`block h-1.5 rounded-full ${index === 2 ? 'w-2/3 bg-[#A9BCA9]' : 'w-3/4 bg-[#E4DED2]'}`} />
                  <span className="mt-1.5 block h-1 w-1/2 rounded-full bg-[#F0EDE7]" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'bookings') {
    return (
      <div className="h-full min-h-40 rounded-xl bg-[#F7F4EE] p-3">
        <div className="grid grid-cols-[1.2fr_1fr_.7fr] gap-2 border-b border-[#E7DFD3] pb-2 text-[8px] font-semibold uppercase tracking-wide text-[#8A8175]">
          <span>Reservation</span><span>Stay</span><span>Status</span>
        </div>
        {[0, 1, 2].map((row) => (
          <div key={row} className="grid grid-cols-[1.2fr_1fr_.7fr] items-center gap-2 border-b border-[#EEE9E0] py-3">
            <span className="h-2 w-4/5 rounded-full bg-[#DCD5C9]" />
            <span className="h-2 w-3/4 rounded-full bg-[#E8E2D8]" />
            <span className={`h-4 w-full rounded-full ${row === 1 ? 'bg-[#F3E9D5]' : 'bg-[#E8EEE8]'}`} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="h-full min-h-40 rounded-xl bg-[#F7F4EE] p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[10px] font-semibold text-[#39342E]">Property overview</span>
        <span className="h-5 w-16 rounded-full bg-white" />
      </div>
      <div className="grid h-24 grid-cols-3 gap-2">
        {[0, 1, 2].map((column) => (
          <div key={column} className="flex items-end gap-1 rounded-lg border border-[#E7DFD3] bg-white p-2">
            {[0, 1, 2, 3].map((bar) => (
              <span
                key={bar}
                className="flex-1 rounded-t-sm bg-[#C9B48C]"
                style={{ height: `${30 + ((bar * 17 + column * 11) % 55)}%` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function PreviewCard({ item, hotelName, heroImage }) {
  return (
    <article className="rounded-2xl border border-[#E8E1D5] bg-white p-4 shadow-[0_8px_28px_rgba(47,37,29,0.04)] sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg text-[#332E28]">{item.label}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#777064]">{item.description}</p>
        </div>
        <span className="rounded-full border border-[#E7DFD3] px-2 py-1 text-[8px] font-semibold uppercase tracking-wider text-[#8A8175]">
          Preview
        </span>
      </div>
      <PreviewIllustration type={item.type} hotelName={hotelName} heroImage={heroImage} />
    </article>
  );
}

export default function MarketingLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { state } = useHotelSaaS();
  const publicHotels = state.hotels.filter((hotel) =>
    hotel.status === 'Active' && hotel.isPublished && hotel.slug && !/^[a-f\d]{24}$/i.test(hotel.slug)
  );
  const demoHotel = publicHotels.find((hotel) =>
    hotel.slug.toLowerCase() === 'royal-palace-jaipur' ||
    hotel.name?.trim().toLowerCase() === 'royal palace jaipur'
  ) || publicHotels[0];
  const demoHotelName = demoHotel?.name || 'Your demo property';
  const demoHotelImage = demoHotel?.heroImage || IMAGES.jaipurHero;
  const storefrontPath = demoHotel?.slug ? `/${demoHotel.slug}` : STOREFRONT_FALLBACK_PATH;
  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className="min-h-screen overflow-hidden bg-[#FBF9F5] text-[#262522]">
      <header className="sticky top-0 z-50 border-b border-[#E8E0D2] bg-[#FBF9F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#top" aria-label="WESTAYS Hospitality Cloud home" className="shrink-0">
            <Brand />
          </a>
          <nav aria-label="Main navigation" className="hidden items-center gap-6 xl:flex">
            {navigation.map((item) => (
              <a key={item.href} href={item.href} className="text-xs font-medium text-[#5F5A51] transition-colors hover:text-[#542B32]">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-5 xl:flex">
            <StorefrontLink href={storefrontPath} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C554B] transition-colors hover:text-[#542B32]">
              Website <ExternalLink className="h-3.5 w-3.5" />
            </StorefrontLink>
            <Link to={ADMIN_LOGIN_PATH} className="inline-flex items-center gap-2 rounded-full bg-[#542B32] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3F1F25]">
              Sign In <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-lg border border-[#E4DDD1] text-[#542B32] xl:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-marketing-navigation"
            onClick={() => setMobileMenuOpen((isOpen) => !isOpen)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileMenuOpen && (
          <div id="mobile-marketing-navigation" className="border-t border-[#E8E0D2] bg-[#FBF9F5] px-4 py-4 shadow-lg xl:hidden">
            <nav aria-label="Mobile navigation" className="mx-auto max-w-7xl space-y-1">
              {navigation.map((item) => (
                <a key={item.href} href={item.href} onClick={closeMobileMenu} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#514B43] hover:bg-[#F1EDE5]">
                  {item.label}
                </a>
              ))}
              <div className="grid grid-cols-2 gap-3 border-t border-[#E8E0D2] pt-4">
                <StorefrontLink href={storefrontPath} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#D8CCB8] px-3 py-2.5 text-xs font-semibold text-[#542B32]">
                  Website<ExternalLink className="h-3.5 w-3.5" />
                </StorefrontLink>
                <Link to={ADMIN_LOGIN_PATH} onClick={closeMobileMenu} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#542B32] px-3 py-2.5 text-xs font-semibold text-white">
                  Sign In <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main>
        <section id="top" className="relative scroll-mt-24">
          <div className="pointer-events-none absolute -right-24 top-8 h-96 w-96 rounded-full bg-[#E9DFC9]/35 blur-3xl" />
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 md:pt-24 lg:grid-cols-[.95fr_1.05fr] lg:gap-12 lg:px-8 lg:pb-28 lg:pt-24">
            <div className="relative z-10 max-w-2xl">
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#DCCFB9] bg-white/70 px-3.5 py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#755B36] sm:text-[10px]">
                
                One platform. Multiple properties. Unified hotel management
              </div>
              <h1 className="font-serif text-[2.8rem] leading-[1.06] tracking-[-0.035em] text-[#302823] sm:text-5xl lg:text-[4.15rem]">
                Everything You Need to Manage, Operate &amp; Grow Your Hotel Business.
              </h1>
              <p className="mt-6 max-w-xl text-sm leading-7 text-[#6A6359] sm:text-base">
                A unified hotel management platform designed to simplify hotel operations. Manage bookings, guests, rooms, frontdesk, housekeeping, payments and multiple properties through one powerful workspace.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to={ADMIN_LOGIN_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#542B32] px-6 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(84,43,50,0.18)] transition hover:-translate-y-0.5 hover:bg-[#3F1F25]">
                  Launch Your Workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <StorefrontLink href={storefrontPath} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#D8CCB8] bg-white/70 px-6 text-sm font-semibold text-[#542B32] transition hover:-translate-y-0.5 hover:border-[#B69A68]">
                  Explore Live Hotel <ExternalLink className="h-4 w-4" />
                </StorefrontLink>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[11px] font-medium text-[#71695F]">
                <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#6F846E]" /> Tenant-scoped workspaces</span>
                <span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4 text-[#9A7546]" /> Built for multi-property teams</span>
              </div>
              <p className="mt-4 text-sm text-[#71695F]">
                Designed &amp; Developed by ❤️{' '}
                <a
                  href="https://www.requingroup.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 transition-colors hover:text-[#542B32]"
                >
                  Requin Solutions Pvt. Ltd
                </a>
              </p>
            </div>
            <WorkspacePreview hotelName={demoHotelName} heroImage={demoHotelImage} />
          </div>
        </section>

        <section id="features" className="scroll-mt-24 border-y border-[#E8E0D2] bg-white/65 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#967541]">A connected operating system</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight text-[#302823] sm:text-4xl">Every essential operation, working together.</h2>
              <p className="mt-4 text-sm leading-6 text-[#71695F]">Give your teams one consistent place to coordinate the work behind every guest stay.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, description }, index) => (
                <article key={title} className="group rounded-2xl border border-[#E8E1D5] bg-[#FBF9F5] p-6 transition duration-200 hover:-translate-y-1 hover:border-[#D2C2A5] hover:bg-white hover:shadow-[0_14px_36px_rgba(47,37,29,0.07)]">
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#E7DDCA] bg-[#F4EFE5] text-[#775B37] transition group-hover:bg-[#542B32] group-hover:text-[#E7CFA0]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[10px] text-[#B5AA98]">0{index + 1}</span>
                  </div>
                  <h3 className="mt-5 font-serif text-xl text-[#332E28]">{title}</h3>
                  <p className="mt-2 text-xs leading-6 text-[#777064]">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="platform-preview" className="scroll-mt-24 bg-[#F4F0E8] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#967541]">Platform preview</p>
                <h2 className="mt-3 font-serif text-3xl leading-tight text-[#302823] sm:text-4xl">Designed around the rhythm of hotel operations.</h2>
                <p className="mt-4 text-sm leading-6 text-[#71695F]">Explore illustrative views of the existing admin and customer-facing modules. These are interface previews, not live account data.</p>
              </div>
              <Link to={ADMIN_LOGIN_PATH} className="inline-flex items-center gap-2 self-start text-xs font-semibold text-[#542B32] hover:underline md:self-auto">
                Open the workspace <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {previews.map((item) => (
                <PreviewCard
                  key={item.type}
                  item={item}
                  hotelName={demoHotelName}
                  heroImage={demoHotelImage}
                />
              ))}
            </div>
          </div>
        </section>

        <section id="properties" className="scroll-mt-24 bg-[#FBF9F5] py-20 sm:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <div className="max-w-xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#967541]">Multi-property by design</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight text-[#302823] sm:text-4xl">One hotel business. Every property in view.</h2>
              <p className="mt-5 text-sm leading-7 text-[#71695F]">Bring multiple branches into a centralized tenant workspace. Keep day-to-day operations connected while assigning staff and access to the properties they support.</p>
              <ul className="mt-7 space-y-3">
                {[
                  'Centralized management across hotel branches',
                  'Branch-level staff assignment and access',
                  'Subscription plans with enforced branch limits',
                ].map((text) => (
                  <li key={text} className="flex items-start gap-3 text-sm text-[#514B43]">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#E9EFE8] text-[#52715F]"><ShieldCheck className="h-3.5 w-3.5" /></span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[1.5rem] border border-[#E8E1D5] bg-white p-5 shadow-[0_18px_55px_rgba(47,37,29,0.07)] sm:p-8">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.17em] text-[#9A7546]">Property structure</p>
                  <h3 className="mt-1 font-serif text-xl text-[#332E28]">A connected portfolio</h3>
                </div>
                <span className="rounded-full border border-[#E7DFD3] px-3 py-1.5 text-[9px] font-semibold text-[#746C60]">Tenant workspace</span>
              </div>
              <div className="flex justify-center">
                <div className="inline-flex items-center gap-3 rounded-xl bg-[#542B32] px-5 py-3 text-white shadow-sm">
                  <Building2 className="h-5 w-5 text-[#E7CFA0]" />
                  <span>
                    <span className="block text-xs font-semibold">Hotel business</span>
                    <span className="block text-[9px] text-white/70">Centralized management</span>
                  </span>
                </div>
              </div>
              <div className="mx-auto h-8 w-px bg-[#C8B58F]" />
              <div className="mx-auto h-px w-[72%] bg-[#C8B58F]" />
              <div className="grid grid-cols-3 gap-2 pt-0 sm:gap-3">
                {['Property 01', 'Property 02', 'Property 03'].map((property) => (
                  <div key={property} className="relative rounded-xl border border-[#E8E1D5] bg-[#FBF9F5] px-2 py-4 text-center sm:px-4">
                    <span className="absolute -top-4 left-1/2 h-4 w-px -translate-x-1/2 bg-[#C8B58F]" />
                    <Building2 className="mx-auto h-5 w-5 text-[#967541]" />
                    <span className="mt-2 block text-[10px] font-semibold text-[#504A41]">{property}</span>
                    <span className="mt-1 block text-[9px] text-[#81796D]">Branch access</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {['Role permissions', 'Staff assignment', 'Plan limits'].map((label) => (
                  <span key={label} className="rounded-full bg-[#F3EFE7] px-3 py-1.5 text-[9px] font-medium text-[#6C6459]">{label}</span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="security" className="scroll-mt-24 border-y border-[#34282A] bg-[#211A1B] py-20 text-white sm:py-24">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[.85fr_1.15fr] lg:px-8">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8BD87]">Security &amp; RBAC</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">The right access, for the right team.</h2>
              <p className="mt-5 text-sm leading-7 text-white/70">Admin APIs authenticate users, resolve active tenant membership and apply role permissions before protected operations.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Authenticated access', 'Protected admin operations require an active authenticated user.'],
                ['Tenant isolation', 'Tenant context is resolved from verified membership, not trusted client IDs.'],
                ['Branch-level checks', 'Branch access is checked against the caller’s tenant membership.'],
                ['Permission-based roles', 'Role and permission guards restrict access to protected actions.'],
              ].map(([title, description]) => (
                <article key={title} className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
                  <ShieldCheck className="h-5 w-5 text-[#D8BD87]" />
                  <h3 className="mt-4 font-serif text-lg">{title}</h3>
                  <p className="mt-2 text-xs leading-6 text-white/65">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="scroll-mt-24 bg-white/65 py-20 sm:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[.7fr_1.3fr] lg:px-8">
            <div className="rounded-2xl border border-[#E8E1D5] bg-[#F4F0E8] p-7 sm:p-9">
              <Brand />
              <div className="mt-8 h-px bg-[#DED5C5]" />
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#967541]">Hotel operations, brought together.</p>
            </div>
            <div className="max-w-2xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#967541]">About WESTAYS</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight text-[#302823] sm:text-4xl">A calmer way to run a modern hotel business.</h2>
              <p className="mt-5 text-sm leading-7 text-[#71695F]">WESTAYS Hospitality Cloud brings essential hotel operations into one platform, helping operators simplify daily work, support their teams and manage growing property portfolios with greater clarity.</p>
            </div>
          </div>
        </section>

        <section className="bg-[#EDE5D7] px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-[1.5rem] bg-[#542B32] px-6 py-10 text-white sm:px-10 lg:flex-row lg:items-center lg:px-14 lg:py-12">
            <div className="max-w-2xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E7CFA0]">A more unified operation starts here</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">Ready to Transform Your Hotel Operations?</h2>
              <p className="mt-4 text-sm leading-6 text-white/75">Bring your bookings, properties, guests and daily hotel operations together in one powerful platform.</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link to={ADMIN_LOGIN_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#E7CFA0] px-6 text-sm font-semibold text-[#342427] transition hover:bg-[#F0DDB8]">
                Launch Your Workspace <ArrowRight className="h-4 w-4" />
              </Link>
              <StorefrontLink href={storefrontPath} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/35 px-6 text-sm font-semibold text-white transition hover:bg-white/10">
                Explore Website <ExternalLink className="h-4 w-4" />
              </StorefrontLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#181512] py-10 text-[#EAE3D7]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 md:grid-cols-[1.2fr_2fr] lg:px-8">
          <div>
            <Brand />
            <p className="mt-4 max-w-xs text-xs leading-6 text-[#B7AEA1]">One considered workspace for hotel teams, properties and guest experiences.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            <div>
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D8BD87]">Platform</h3>
              <div className="mt-4 space-y-3">
                <a href="#features" className="block text-xs text-[#C8C0B5] hover:text-white">Key Features</a>
                <a href="#platform-preview" className="block text-xs text-[#C8C0B5] hover:text-white">Platform Overview</a>
              </div>
            </div>
            <div>
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D8BD87]">Operations</h3>
              <div className="mt-4 space-y-3">
                <a href="#properties" className="block text-xs text-[#C8C0B5] hover:text-white">Multi-Property</a>
                <a href="#security" className="block text-xs text-[#C8C0B5] hover:text-white">Security &amp; RBAC</a>
              </div>
            </div>
            <div>
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D8BD87]">Company</h3>
              <div className="mt-4 space-y-3">
                <a href="#about" className="block text-xs text-[#C8C0B5] hover:text-white">About WESTAYS</a>
              </div>
            </div>
            <div>
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D8BD87]">Access</h3>
              <div className="mt-4 space-y-3">
                <Link to={ADMIN_LOGIN_PATH} className="block text-xs text-[#C8C0B5] hover:text-white">Sign In</Link>
                <StorefrontLink href={storefrontPath} className="inline-flex items-center gap-1.5 text-xs text-[#C8C0B5] hover:text-white">
                  Website <ExternalLink className="h-3 w-3" />
                </StorefrontLink>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-10 grid max-w-7xl gap-3 border-t border-white/10 px-4 pt-5 text-[10px] text-[#9D958A] sm:grid-cols-2 sm:px-6 lg:grid-cols-[1fr_auto_1fr] lg:px-8">
          <span>© {new Date().getFullYear()} WESTAYS Hospitality Cloud. All rights reserved.</span>
          <span className="sm:col-span-2 sm:text-center lg:col-span-1">Made for the people behind exceptional stays.</span>
          <span className="sm:col-span-2 sm:text-center lg:col-span-1 lg:text-right">
            Designed &amp; Developed by ❤️{' '}
            <a
              href="https://www.requingroup.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D8BD87] underline underline-offset-2 transition-colors hover:text-white"
            >
              Requin Solutions Pvt. Ltd
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
