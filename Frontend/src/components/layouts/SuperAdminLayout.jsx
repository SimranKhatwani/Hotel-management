import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Layers,
  CreditCard,
  Receipt,
  Users,
  Sliders,
  LifeBuoy,
  Megaphone,
  ScrollText,
  Settings,
  LogOut,
  RotateCcw,
  Menu,
  X,
  Globe,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { ConfirmDialog } from '../common/Modal';

const SA_NAV = [
  { to: '/sa', label: 'Platform Overview', icon: LayoutDashboard, end: true },
  { to: '/sa/tenants', label: 'Registered Hotel', icon: Building2 },
  { to: '/sa/plans', label: 'Subscription Plans', icon: Layers },
  { to: '/sa/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/sa/payments', label: 'Platform Payments', icon: Receipt },
  { to: '/sa/users', label: 'Platform Users', icon: Users },
  { to: '/sa/features', label: 'Feature Matrix', icon: Sliders },
  { to: '/sa/support', label: 'Support Tickets', icon: LifeBuoy },
  { to: '/sa/notifications', label: 'Announcements', icon: Megaphone },
  { to: '/sa/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { to: '/sa/settings', label: 'Platform Settings', icon: Settings },
];

export default function SuperAdminLayout() {
  const { auth, state, logoutSuperAdmin, resetDemoData } = useHotelSaaS();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const navigate = useNavigate();

  if (!auth.superAdminUser) {
    return <Navigate to="/sa/login" replace />;
  }

  const renderLinks = (onClick) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {SA_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#C4A46A] text-[#181512]'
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
    <div className="min-h-screen flex bg-[#F7F5F0] text-[#1C1917]">
      {/* Dark Executive Control Plane Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#181512] text-white shrink-0 no-print">
        <div className="h-16 px-5 border-b border-[#2E2924] flex flex-col justify-center">
          <div className="font-serif text-base font-semibold tracking-tight text-white truncate">
            {state.platformSettings.brandName}
          </div>
          <div className="text-[11px] text-[#C4A46A]">Super Admin Control Plane</div>
        </div>

        {renderLinks(undefined)}

        <div className="p-3 border-t border-[#2E2924] space-y-1.5">
          <Link
            to="/"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#D6CFC2] hover:bg-[#26211D] hover:text-white"
          >
            <Globe className="w-4 h-4 text-[#C4A46A]" />
            Public Hotel Website
          </Link>
          <button
            type="button"
            onClick={() => {
              logoutSuperAdmin();
              navigate('/sa/login');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-[#26211D] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#14110F]/65" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 bg-[#181512] text-white h-full flex flex-col z-10">
            <div className="h-16 px-4 border-b border-[#2E2924] flex items-center justify-between">
              <div className="font-serif text-sm font-semibold">{state.platformSettings.brandName}</div>
              <button type="button" onClick={() => setMobileOpen(false)} className="p-2 text-[#D6CFC2]">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#E6E0D4] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#44403C] hover:bg-[#F3EFE7]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <div className="text-[11px] text-[#78716C]">Platform Governance &amp; Billing</div>
              <div className="text-sm font-semibold text-[#1C1917]">
                {auth.superAdminUser.name} ({auth.superAdminUser.email})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#44403C] bg-[#FAF8F4] border border-[#E6E0D4] hover:bg-[#EFECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
            <Link
              to="/admin/login"
              className="hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-medium text-[#542B32] border border-[#D9CBB6] hover:bg-[#FAF3E8] rounded-lg whitespace-nowrap shrink-0"
            >
              Hotel Admin Console
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetDemoData}
        title="Restore Initial Demo Dataset?"
        message="This will reset all hotels, subscriptions, rooms, bookings, and CMS settings back to the default demo state."
        confirmLabel="Reset Demo Data"
      />
    </div>
  );
}
