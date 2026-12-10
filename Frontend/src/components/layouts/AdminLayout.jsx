import React, { useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building,
  BedDouble,
  DoorOpen,
  CalendarDays,
  ClipboardList,
  UserCheck,
  Users,
  IndianRupee,
  Tag,
  CreditCard,
  Sparkles,
  UserCog,
  UtensilsCrossed,
  Briefcase,
  BarChart3,
  Globe,
  Image,
  Bell,
  MessageSquare,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  Menu,
  X,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { ConfirmDialog } from '../common/Modal';
import { isModuleAccessible, resolveModuleKeyFromPath } from '../../utils/adminModules';

const NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      { to: '/admin', moduleKey: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/front-desk', moduleKey: 'front-desk', label: 'Front Desk', icon: UserCheck, permission: 'booking.view' },
      { to: '/admin/reservations', moduleKey: 'reservations', label: 'Reservations', icon: ClipboardList, permission: 'booking.view' },
      { to: '/admin/inventory', moduleKey: 'inventory', label: 'Room Inventory', icon: CalendarDays, permission: 'room.view' },
      { to: '/admin/housekeeping', moduleKey: 'housekeeping', label: 'Housekeeping', icon: Sparkles, feature: 'housekeeping', permission: 'housekeeping.view' },
    ],
  },
  {
    label: 'Property & Rates',
    items: [
      { to: '/admin/hotel-profile', moduleKey: 'hotel-profile', label: 'Hotel Profile', icon: Building, permission: 'hotel.view' },
      { to: '/admin/room-categories', moduleKey: 'room-categories', label: 'Room Categories', icon: BedDouble, permission: 'room.view' },
      { to: '/admin/rooms', moduleKey: 'rooms', label: 'Rooms', icon: DoorOpen, permission: 'room.view' },
      { to: '/admin/pricing', moduleKey: 'pricing', label: 'Rate & Pricing', icon: IndianRupee, permission: 'rate.view' },
      { to: '/admin/coupons', moduleKey: 'coupons', label: 'Coupons & Offers', icon: Tag, feature: 'coupons', permission: 'coupon.view' },
    ],
  },
  {
    label: 'Guests & Revenue',
    items: [
      { to: '/admin/guests', moduleKey: 'guests', label: 'Guests / CRM', icon: Users, permission: 'guest.view' },
      { to: '/admin/payments', moduleKey: 'payments', label: 'Payments & Billing', icon: CreditCard, permission: 'payment.view' },
      { to: '/admin/restaurant', moduleKey: 'restaurant', label: 'Restaurant & Dining', icon: UtensilsCrossed, feature: 'restaurantPos', permission: 'service.view' },
      { to: '/admin/services', moduleKey: 'services', label: 'Guest Services', icon: Briefcase, permission: 'service.view' },
    ],
  },
  {
    label: 'Website Management',
    items: [
      { to: '/admin/cms/overview', moduleKey: 'website-cms', label: 'Website Overview', icon: LayoutDashboard, feature: 'websiteCms', permission: 'website.view' },
      { to: '/admin/cms/dining', moduleKey: 'website-cms', label: 'Dining', icon: UtensilsCrossed, feature: 'websiteCms', permission: 'website.view' },
      { to: '/admin/cms/offers', moduleKey: 'website-cms', label: 'Current Offers', icon: Tag, feature: 'websiteCms', permission: 'website.view' },
      { to: '/admin/cms/patrons', moduleKey: 'website-cms', label: 'Notes from Our Patrons', icon: MessageSquare, feature: 'websiteCms', permission: 'website.view' },
      { to: '/admin/cms/gallery', moduleKey: 'website-cms', label: 'Hotel Gallery', icon: Image, feature: 'websiteCms', permission: 'website.view' },
      { to: '/admin/cms/banners', moduleKey: 'website-cms', label: 'Website Banners', icon: Globe, feature: 'websiteCms', permission: 'website.view' },
      { to: '/admin/cms/pages', moduleKey: 'website-cms', label: 'Content Pages', icon: Building, feature: 'websiteCms', permission: 'website.view' },
    ],
  },
  {
    label: 'Platform & Team',
    items: [
      { to: '/admin/reports', moduleKey: 'reports', label: 'Reports & Analytics', icon: BarChart3, feature: 'advancedReports', permission: 'reports.view' },
      { to: '/admin/staff', moduleKey: 'staff', label: 'Staff Management', icon: UserCog, permission: 'staff.view' },
      { to: '/admin/notifications', moduleKey: 'notifications', label: 'Notifications', icon: Bell, permission: 'notification.view' },
      { to: '/admin/settings', moduleKey: 'settings', label: 'Settings', icon: Settings, permission: 'tenant.view' },
    ],
  },
];

let lastWebSidebarScrollTop = 0;

export default function AdminLayout() {
  const { auth, state, getTenantPlan, hasPlanFeature, logoutHotelAdmin, switchAdminBranch, resetDemoData } =
    useHotelSaaS();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const desktopNavRef = useRef(null);

  useLayoutEffect(() => {
    const restore = () => {
      if (desktopNavRef.current) {
        desktopNavRef.current.scrollTop = lastWebSidebarScrollTop;
      }
    };
    restore();
    const rafId = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(rafId);
  }, [pathname, collapsed, state.loadingAdmin]);

  if (state.loadingAdmin && !auth.adminUser) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center text-sm text-[#57534E]">
        Loading Property Console...
      </div>
    );
  }

  if (!auth.adminUser) {
    return <Navigate to="/admin/login" replace />;
  }

  const tenant = state.hotels.find((h) => h.id === auth.adminUser.tenantId) ||
    state.hotels[0] || {
      id: auth.adminUser.tenantId,
      name: auth.adminUser.hotelName || 'Hotel Property',
      city: '',
      status: 'Active',
      policies: {},
      settings: { gstRate: 12 },
    };
  const plan = getTenantPlan(tenant.id);
  const publicWebsitePath = tenant?.slug ? `/${tenant.slug}` : state.hotels[0]?.slug ? `/${state.hotels[0].slug}` : '/grand-heritage-jaipur';
  const permissions = new Set(auth.adminUser.permissions || []);
  const unreadCount = state.notifications.filter(
    (n) => (n.tenantId === tenant.id || n.tenantId === 'ALL') && !n.read
  ).length;

  const currentModuleKey = resolveModuleKeyFromPath(pathname);
  const currentNavItem = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.moduleKey === currentModuleKey);
  const hasCurrentRouteAccess = isModuleAccessible(
    auth.adminUser,
    currentModuleKey,
    currentNavItem?.permission || null
  );

  const renderSidebarLinks = (onItemClick, isDesktop = false) => (
    <div
      ref={isDesktop ? desktopNavRef : undefined}
      onScroll={isDesktop ? (e) => { lastWebSidebarScrollTop = e.currentTarget.scrollTop; } : undefined}
      className="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-5"
    >
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter(
          (item) => isModuleAccessible(auth.adminUser, item.moduleKey, item.permission)
        );
        if (visibleItems.length === 0) return null;
        return (
        <div key={group.label}>
          {!collapsed && (
            <div className="px-3 mb-1.5 text-[11px] font-semibold tracking-wider text-[#9A9184]">
              {group.label}
            </div>
          )}
          <div className="space-y-0.5">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const locked = item.feature && !hasPlanFeature(tenant.id, item.feature);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onItemClick}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#542B32] text-white shadow-sm'
                        : 'text-[#44403C] hover:text-[#1C1917] hover:bg-[#F3EFE7]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#E7CFA0]' : 'text-[#78716C]'
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!collapsed && item.to === '/admin/notifications' && unreadCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono tabular-nums rounded ${
                            isActive
                              ? 'bg-white/15 text-white'
                              : 'bg-[#FAF3E0] text-[#854D0E] border border-[#EAD6A4]'
                          }`}
                        >
                          {unreadCount}
                        </span>
                      )}
                      {!collapsed && locked && (
                        <span className="text-[10px] font-semibold text-[#B6914F]">Pro</span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F5F0] text-[#1C1917]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:sticky lg:top-0 lg:h-screen flex-col bg-white border-r border-[#E6E0D4] transition-all duration-200 shrink-0 ${
          collapsed ? 'w-[76px]' : 'w-64'
        } no-print`}
      >
        <div className="h-16 px-4 border-b border-[#E6E0D4] flex items-center justify-between gap-2 bg-[#FAF8F4]">
          {!collapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#542B32] text-[#E7CFA0] font-serif text-xs font-semibold flex items-center justify-center shrink-0">
                {tenant.logoText || 'RPJ'}
              </div>
              <div className="min-w-0">
                <div className="font-serif text-sm font-semibold text-[#1C1917] truncate">
                  {tenant.name}
                </div>
                <div className="text-[11px] text-[#78716C] truncate">
                  {plan?.name} · {tenant.city}
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg text-[#78716C] hover:bg-[#EFECE4] shrink-0 cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {renderSidebarLinks(undefined, true)}

        <div className="p-3 border-t border-[#E6E0D4] space-y-1.5 bg-[#FAF8F4]">
          <a
            href={publicWebsitePath}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#44403C] hover:bg-[#EFECE4] transition-colors"
          >
            <ExternalLink className="w-4 h-4 shrink-0 text-[#B6914F]" />
            {!collapsed && <span className="truncate">View Public Website</span>}
          </a>
          <button
            type="button"
            onClick={async () => {
              await logoutHotelAdmin();
              navigate('/admin/login', { replace: true });
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#991B1B] hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#14110F]/55" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-full bg-white h-full flex flex-col z-10 shadow-xl">
            <div className="h-16 px-4 border-b border-[#E6E0D4] flex items-center justify-between bg-[#FAF8F4]">
              <div className="min-w-0">
                <div className="font-serif text-sm font-semibold text-[#1C1917] truncate">{tenant.name}</div>
                <div className="text-xs text-[#78716C]">{plan?.name} Plan</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-[#78716C] hover:bg-[#EFECE4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarLinks(() => setMobileOpen(false), false)}
            <div className="p-3 border-t border-[#E6E0D4] space-y-1">
              <a
                href={publicWebsitePath}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#44403C] hover:bg-[#EFECE4] rounded-lg"
              >
                <ExternalLink className="w-4 h-4" />
                View Public Website
              </a>
              <button
                type="button"
                onClick={async () => {
                  await logoutHotelAdmin();
                  navigate('/admin/login', { replace: true });
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#991B1B] hover:bg-red-50 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Workspace Body */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#E6E0D4] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#44403C] hover:bg-[#F3EFE7]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-[#78716C] truncate">
                {tenant.name} · Property Operations Console
              </div>
              <div className="text-sm font-semibold text-[#1C1917] truncate">
                {auth.adminUser.name} ({auth.adminUser.role})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {state.branches.length > 1 && (
              <select
                value={auth.adminUser.branchId || tenant.id}
                onChange={(e) => switchAdminBranch(e.target.value)}
                className="hidden sm:block px-3 py-1.5 text-xs font-medium bg-[#FAF8F4] border border-[#E6E0D4] rounded-lg text-[#44403C] focus:outline-none focus:border-[#542B32]"
                aria-label="Switch branch"
              >
                {state.branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    Branch: {b.name}
                  </option>
                ))}
              </select>
            )}

            <Link
              to="/admin/notifications"
              className="relative p-2 rounded-lg text-[#44403C] hover:bg-[#F3EFE7] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 px-1 min-w-[16px] h-4 text-[10px] font-mono font-semibold bg-[#542B32] text-white rounded flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#44403C] bg-[#FAF8F4] border border-[#E6E0D4] hover:bg-[#EFECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sync DB
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto">
          {tenant.status !== 'Active' && (
            <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
              This property is currently marked <strong>{tenant.status}</strong> by the Platform Admin. Public reservations are paused.
            </div>
          )}
          {hasCurrentRouteAccess ? (
            <Outlet context={{ tenant, plan }} />
          ) : (
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-8 text-center max-w-lg mx-auto mt-10 shadow-sm space-y-3">
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
                Access Restricted
              </div>
              <h2 className="font-serif text-2xl text-[#1C1917]">Module Not Permitted</h2>
              <p className="text-sm text-[#57534E]">
                This module is not enabled for your account. Contact your Hotel Administrator to adjust Staff Management permissions.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="px-4 py-2 bg-[#542B32] text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetDemoData}
        title="Refresh Workspace from Database?"
        message="This will reload all branches, rooms, bookings, guests, payments, and settings from MongoDB."
        confirmLabel="Sync Now"
        danger={false}
      />
    </div>
  );
}
