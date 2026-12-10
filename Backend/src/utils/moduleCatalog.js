import { SYSTEM_ROLE_CODES } from './constants.js';

export const ADMIN_MODULE_CATALOG = Object.freeze([
  {
    key: 'dashboard',
    label: 'Dashboard',
    group: 'Operations',
    description: 'Overview KPIs, live occupancy, arrivals & revenue summary',
    viewPermissions: [],
    grantPermissions: [],
  },
  {
    key: 'front-desk',
    label: 'Front Desk',
    group: 'Operations',
    description: 'Today arrivals, departures, check-in & check-out desk',
    viewPermissions: ['booking.view'],
    grantPermissions: ['booking.view', 'frontdesk.checkin', 'frontdesk.checkout', 'room.view', 'guest.view'],
  },
  {
    key: 'reservations',
    label: 'Reservations',
    group: 'Operations',
    description: 'Manage bookings, room allocation, dates & cancellations',
    viewPermissions: ['booking.view'],
    grantPermissions: [
      'booking.view',
      'booking.create',
      'booking.update',
      'booking.cancel',
      'room.view',
      'guest.view',
      'rate.view',
      'coupon.view',
    ],
  },
  {
    key: 'inventory',
    label: 'Room Inventory',
    group: 'Operations',
    description: 'Availability calendar & category room allotment matrix',
    viewPermissions: ['room.view'],
    grantPermissions: ['room.view', 'booking.view'],
  },
  {
    key: 'housekeeping',
    label: 'Housekeeping',
    group: 'Operations',
    description: 'Cleaning schedules, room readiness & housekeeping tasks',
    viewPermissions: ['housekeeping.view'],
    grantPermissions: ['housekeeping.view', 'housekeeping.manage', 'room.view', 'room.update'],
  },
  {
    key: 'maintenance',
    label: 'Maintenance',
    group: 'Operations',
    description: 'Engineering repair requests & out-of-service room blocks',
    viewPermissions: ['maintenance.view'],
    grantPermissions: ['maintenance.view', 'maintenance.manage', 'room.view', 'room.update'],
  },
  {
    key: 'hotel-profile',
    label: 'Hotel Profile',
    group: 'Property & Rates',
    description: 'Property details, GSTIN, check-in/out timings & publishing',
    viewPermissions: ['hotel.view'],
    grantPermissions: ['hotel.view', 'hotel.manage', 'branch.view', 'branch.update', 'tenant.view'],
  },
  {
    key: 'room-categories',
    label: 'Room Categories',
    group: 'Property & Rates',
    description: 'Room types, base tariffs, meal add-ons, photos & counts',
    viewPermissions: ['room.view'],
    grantPermissions: ['room.view', 'room.create', 'room.update', 'room.delete'],
  },
  {
    key: 'rooms',
    label: 'Rooms',
    group: 'Property & Rates',
    description: 'Individual room directory, numbers & room status updates',
    viewPermissions: ['room.view'],
    grantPermissions: ['room.view', 'room.create', 'room.update', 'room.delete'],
  },
  {
    key: 'pricing',
    label: 'Rate & Pricing',
    group: 'Property & Rates',
    description: 'Dynamic pricing rules, weekend/seasonal adjustments',
    viewPermissions: ['rate.view'],
    grantPermissions: ['rate.view', 'rate.manage', 'room.view'],
  },
  {
    key: 'coupons',
    label: 'Coupons & Offers',
    group: 'Property & Rates',
    description: 'Promotional discount codes & usage rules',
    viewPermissions: ['coupon.view'],
    grantPermissions: ['coupon.view', 'coupon.manage'],
  },
  {
    key: 'guests',
    label: 'Guests / CRM',
    group: 'Guests & Revenue',
    description: 'Guest directory, stay history, preferences & VIP tiers',
    viewPermissions: ['guest.view'],
    grantPermissions: ['guest.view', 'guest.manage'],
  },
  {
    key: 'payments',
    label: 'Payments & Billing',
    group: 'Guests & Revenue',
    description: 'Payment ledger, GST tax invoices, refunds & settlements',
    viewPermissions: ['payment.view'],
    grantPermissions: [
      'payment.view',
      'payment.create',
      'payment.refund',
      'invoice.view',
      'invoice.create',
      'folio.view',
      'folio.manage',
    ],
  },
  {
    key: 'folios',
    label: 'Guest Folios',
    group: 'Guests & Revenue',
    description: 'Open guest folios, extra charges & final balance settlements',
    viewPermissions: ['folio.view'],
    grantPermissions: ['folio.view', 'folio.manage'],
  },
  {
    key: 'restaurant',
    label: 'Restaurant & Dining',
    group: 'Guests & Revenue',
    description: 'Menu items, room service orders & table reservations',
    viewPermissions: ['service.view'],
    grantPermissions: ['service.view', 'service.manage', 'booking.view'],
  },
  {
    key: 'services',
    label: 'Guest Services',
    group: 'Guests & Revenue',
    description: 'Ancillary services, transfers & concierge add-ons',
    viewPermissions: ['service.view'],
    grantPermissions: ['service.view', 'service.manage'],
  },
  {
    key: 'website-cms',
    label: 'Website Management',
    group: 'Website Management',
    description: 'Manage Dining, Offers, Patron Notes, Gallery, Banners & Pages',
    viewPermissions: ['website.view'],
    grantPermissions: ['website.view', 'website.manage', 'hotel.view'],
  },
  {
    key: 'reports',
    label: 'Reports & Analytics',
    group: 'Platform & Team',
    description: 'Revenue, ADR, RevPAR, occupancy & audit analytics',
    viewPermissions: ['reports.view'],
    grantPermissions: ['reports.view', 'reports.export', 'audit.view'],
  },
  {
    key: 'staff',
    label: 'Staff Management',
    group: 'Platform & Team',
    description: 'Team directory, onboarding, roles & module permissions',
    viewPermissions: ['staff.view'],
    grantPermissions: ['staff.view', 'staff.create', 'staff.update', 'role.view', 'permission.view'],
  },
  {
    key: 'notifications',
    label: 'Notifications',
    group: 'Platform & Team',
    description: 'Real-time operational alerts & staff notifications',
    viewPermissions: ['notification.view'],
    grantPermissions: ['notification.view'],
  },
  {
    key: 'settings',
    label: 'Settings',
    group: 'Platform & Team',
    description: 'Property GST defaults, cancellation & invoice preferences',
    viewPermissions: ['tenant.view'],
    grantPermissions: ['tenant.view', 'tenant.update', 'hotel.view', 'hotel.manage'],
  },
]);

export const VALID_MODULE_KEYS = new Set(ADMIN_MODULE_CATALOG.map((m) => m.key));
export const MODULE_BY_KEY = Object.fromEntries(ADMIN_MODULE_CATALOG.map((m) => [m.key, m]));

const ALL_CATALOG_GRANT_PERMISSIONS = new Set(
  ADMIN_MODULE_CATALOG.flatMap((m) => m.grantPermissions)
);

export function getPermissionsForModules(moduleKeys = []) {
  const perms = new Set();
  for (const key of moduleKeys || []) {
    const entry = MODULE_BY_KEY[key];
    if (!entry) continue;
    for (const perm of entry.grantPermissions) {
      perms.add(perm);
    }
  }
  return perms;
}

export function deriveModulesFromPermissions(permissionSet, roleCode = '') {
  const upperRole = String(roleCode || '').toUpperCase();
  if (
    upperRole === SYSTEM_ROLE_CODES.TENANT_OWNER ||
    upperRole === SYSTEM_ROLE_CODES.SUPER_ADMIN
  ) {
    return ADMIN_MODULE_CATALOG.map((m) => m.key);
  }

  const perms = permissionSet instanceof Set ? permissionSet : new Set(permissionSet || []);
  return ADMIN_MODULE_CATALOG.filter((mod) => {
    if (!mod.viewPermissions.length) return true;
    return mod.viewPermissions.some((p) => perms.has(p));
  }).map((mod) => mod.key);
}

/**
 * Resolves effective RBAC permissions for a tenant membership by combining role permissions
 * with per-member `allowedModules` overrides when configured.
 */
export function computeEffectivePermissions(rolePermissionsSet, roleCode, allowedModules) {
  const base = rolePermissionsSet instanceof Set ? new Set(rolePermissionsSet) : new Set(rolePermissionsSet || []);
  const upperRole = String(roleCode || '').toUpperCase();

  if (
    upperRole === SYSTEM_ROLE_CODES.TENANT_OWNER ||
    upperRole === SYSTEM_ROLE_CODES.SUPER_ADMIN ||
    !Array.isArray(allowedModules)
  ) {
    return base;
  }

  const normalizedKeys = allowedModules.filter((k) => VALID_MODULE_KEYS.has(k));
  const checkedGrants = getPermissionsForModules(normalizedKeys);

  // Strip permissions belonging only to unchecked modules, then union grants for checked modules
  const effective = new Set();
  for (const perm of base) {
    if (!ALL_CATALOG_GRANT_PERMISSIONS.has(perm) || checkedGrants.has(perm)) {
      effective.add(perm);
    }
  }
  for (const perm of checkedGrants) {
    effective.add(perm);
  }
  return effective;
}
