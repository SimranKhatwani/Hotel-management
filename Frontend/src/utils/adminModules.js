export const ADMIN_MODULE_CATALOG = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    group: 'Operations',
    description: 'Overview KPIs, live occupancy, arrivals & revenue summary',
  },
  {
    key: 'front-desk',
    label: 'Front Desk',
    group: 'Operations',
    description: 'Today arrivals, departures, check-in & check-out desk',
  },
  {
    key: 'reservations',
    label: 'Reservations',
    group: 'Operations',
    description: 'Manage bookings, room allocation, dates & cancellations',
  },
  {
    key: 'inventory',
    label: 'Room Inventory',
    group: 'Operations',
    description: 'Availability calendar & category room allotment matrix',
  },
  {
    key: 'housekeeping',
    label: 'Housekeeping',
    group: 'Operations',
    description: 'Cleaning schedules, room readiness & housekeeping tasks',
  },
  {
    key: 'maintenance',
    label: 'Maintenance',
    group: 'Operations',
    description: 'Engineering repair requests & room maintenance (Mobile App)',
  },
  {
    key: 'hotel-profile',
    label: 'Hotel Profile',
    group: 'Property & Rates',
    description: 'Property details, GSTIN, check-in/out timings & publishing',
  },
  {
    key: 'room-categories',
    label: 'Room Categories',
    group: 'Property & Rates',
    description: 'Room types, base tariffs, meal add-ons, photos & counts',
  },
  {
    key: 'rooms',
    label: 'Rooms',
    group: 'Property & Rates',
    description: 'Individual room directory, numbers & room status updates',
  },
  {
    key: 'pricing',
    label: 'Rate & Pricing',
    group: 'Property & Rates',
    description: 'Dynamic pricing rules, weekend/seasonal adjustments',
  },
  {
    key: 'coupons',
    label: 'Coupons & Offers',
    group: 'Property & Rates',
    description: 'Promotional discount codes & usage rules',
  },
  {
    key: 'guests',
    label: 'Guests / CRM',
    group: 'Guests & Revenue',
    description: 'Guest directory, stay history, preferences & VIP tiers',
  },
  {
    key: 'payments',
    label: 'Payments & Billing',
    group: 'Guests & Revenue',
    description: 'Payment ledger, GST tax invoices, refunds & settlements',
  },
  {
    key: 'folios',
    label: 'Guest Folios',
    group: 'Guests & Revenue',
    description: 'Open guest folios & extra charges (Mobile App)',
  },
  {
    key: 'restaurant',
    label: 'Restaurant & Dining',
    group: 'Guests & Revenue',
    description: 'Menu items, room service orders & table reservations',
  },
  {
    key: 'services',
    label: 'Guest Services',
    group: 'Guests & Revenue',
    description: 'Ancillary services, transfers & concierge add-ons',
  },
  {
    key: 'website-cms',
    label: 'Website Management',
    group: 'Website Management',
    description: 'Manage Dining, Offers, Patron Notes, Gallery, Banners & Pages',
  },
  {
    key: 'reports',
    label: 'Reports & Analytics',
    group: 'Platform & Team',
    description: 'Revenue, ADR, RevPAR, occupancy & audit analytics',
  },
  {
    key: 'staff',
    label: 'Staff Management',
    group: 'Platform & Team',
    description: 'Team directory, onboarding, roles & module permissions',
  },
  {
    key: 'notifications',
    label: 'Notifications',
    group: 'Platform & Team',
    description: 'Real-time operational alerts & staff notifications',
  },
  {
    key: 'settings',
    label: 'Settings',
    group: 'Platform & Team',
    description: 'Property GST defaults, cancellation & invoice preferences',
  },
];

export function isModuleAccessible(adminUser, moduleKey, fallbackPermission = null) {
  if (!adminUser) return false;
  const roleCode = String(adminUser.roleCode || '').toUpperCase();
  if (roleCode === 'TENANT_OWNER' || roleCode === 'SUPER_ADMIN') {
    return true;
  }

  if (Array.isArray(adminUser.allowedModules)) {
    return adminUser.allowedModules.includes(moduleKey);
  }

  if (fallbackPermission) {
    return (adminUser.permissions || []).includes(fallbackPermission);
  }
  return true;
}

export function resolveModuleKeyFromPath(pathname = '') {
  const clean = String(pathname || '').replace(/\/+$/, '');
  if (clean === '/admin' || clean === '') return 'dashboard';
  if (clean.startsWith('/admin/cms')) return 'website-cms';
  const segment = clean.replace(/^\/admin\//, '').split('/')[0];
  return segment || 'dashboard';
}
