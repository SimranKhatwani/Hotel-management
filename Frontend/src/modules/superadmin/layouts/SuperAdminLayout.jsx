import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Layers,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { useSuperAdminAuth } from '../context/SuperAdminAuthContext';
import { ConfirmDialog } from '../../../components/common/Modal';

const NAV_ITEMS = [
  { to: '/sd/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/sd/tenants', label: 'Tenant Management', icon: Building2 },
  { to: '/sd/users', label: 'Users', icon: Users },
  { to: '/sd/plans', label: 'Subscription Plans', icon: Layers },
  { to: '/sd/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/sd/reports', label: 'Platform Reports', icon: BarChart3 },
  { to: '/sd/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES = [
  { prefix: '/sd/dashboard', title: 'Platform Overview', subtitle: 'Multi-tenant metrics & health' },
  { prefix: '/sd/tenants/', title: 'Tenant Details', subtitle: 'Branches, subscription & audit history' },
  { prefix: '/sd/tenants', title: 'Tenant Management', subtitle: 'Onboard & govern hotel groups' },
  { prefix: '/sd/users', title: 'Platform Users', subtitle: 'All application users & tenant associations' },
  { prefix: '/sd/plans', title: 'Subscription Plans', subtitle: 'SaaS pricing tiers & entitlements' },
  { prefix: '/sd/subscriptions', title: 'Subscriptions', subtitle: 'Active billing cycles & plan assignments' },
  { prefix: '/sd/reports', title: 'Platform Reports', subtitle: 'Revenue, occupancy, GST & CSV exports' },
  { prefix: '/sd/settings', title: 'Super Admin Settings', subtitle: 'Profile, user governance & audit logs' },
];

export default function SuperAdminLayout() {
  const { user, role, logout } = useSuperAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const activeMeta =
    ROUTE_TITLES.find((item) => location.pathname.startsWith(item.prefix)) || ROUTE_TITLES[0];

  const handleLogoutConfirm = async () => {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    navigate('/sd', { replace: true });
  };

  const renderNavLinks = (onNavigate) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Super Admin navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#C4A46A] text-[#181512] shadow-sm'
                  : 'text-[#D6CFC2] hover:text-white hover:bg-[#26211D]'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F5EF] text-[#1C1917]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen flex-col w-64 bg-[#181512] text-white shrink-0 border-r border-[#2E2924] no-print">
        <div className="h-16 px-5 border-b border-[#2E2924] flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#C4A46A] text-[#181512] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-serif text-base font-semibold tracking-tight text-white truncate">
              WESTAYS Cloud
            </div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#C4A46A] font-semibold">
              Super Admin Console
            </div>
          </div>
        </div>

        {renderNavLinks(undefined)}

        <div className="p-3 border-t border-[#2E2924] space-y-2">
          <div className="px-3 py-2 rounded-lg bg-[#221E1A] border border-white/5">
            <div className="text-xs font-semibold text-white truncate">{user?.name || 'Super Admin'}</div>
            <div className="text-[11px] text-[#B8B0A4] truncate">{user?.email}</div>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => setConfirmLogout(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#D6CFC2] hover:bg-[#26211D] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#C4A46A]" />
            <span>{loggingOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#181512] text-white flex flex-col h-full shadow-2xl">
            <div className="h-16 px-4 border-b border-[#2E2924] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#C4A46A] text-[#181512] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <span className="font-serif font-semibold text-base">Super Admin</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-[#D6CFC2] hover:text-white hover:bg-[#26211D]"
                aria-label="Close sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
            <div className="p-3 border-t border-[#2E2924]">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setConfirmLogout(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#D6CFC2] hover:bg-[#26211D] hover:text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#C4A46A]" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#E6E0D4] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#44403C] hover:bg-[#F5F2EB] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#78716C]">
                <span>/sd</span>
                <ChevronRight className="w-3 h-3" />
                <span className="text-[#8A6A33] font-semibold truncate">{activeMeta.title}</span>
              </div>
              <div className="text-xs text-[#6B655C] hidden sm:block truncate">
                {activeMeta.subtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF3E8] border border-[#E6D6B8] text-[11px] font-semibold text-[#8A6A33]">
              <ShieldCheck className="w-3.5 h-3.5" />
              {role?.code || user?.accountType || 'SUPER_ADMIN'}
            </span>

            <NavLink
              to="/sd/settings"
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E6E0D4] bg-[#FAF8F4] hover:bg-[#EFECE4] transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-[#181512] text-[#C4A46A] text-[11px] font-semibold flex items-center justify-center uppercase">
                {(user?.name || 'S')[0]}
              </div>
              <div className="text-left leading-tight">
                <div className="text-xs font-semibold text-[#1C1917] max-w-[140px] truncate">
                  {user?.name || 'Super Admin'}
                </div>
                <div className="text-[10px] text-[#78716C] max-w-[140px] truncate">{user?.email}</div>
              </div>
            </NavLink>

            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#542B32] border border-[#D9CBB6] hover:bg-[#FAF3E8] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogoutConfirm}
        title="Sign Out of Super Admin"
        message="This will end your Super Admin control plane session and invalidate the active refresh token."
        confirmLabel="Sign Out"
        danger={false}
      />
    </div>
  );
}
