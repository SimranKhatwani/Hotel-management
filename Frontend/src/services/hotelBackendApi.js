import { adminClient, customerClient, publicClient } from './apiClients';
import { IMAGES } from '../data/assets';

const PRESET_IMAGE_ENTRIES = [
  ['hero_royal_palace_jaipur_1796214924065', IMAGES.jaipurHero],
  ['hero_lakeview_udaipur_1796214923919', IMAGES.udaipurHero],
  ['hero_grand_heritage_mumbai_1796214924811', IMAGES.mumbaiHero],
  ['suite_presidential_interior_1796214926045', IMAGES.suiteInterior],
  ['dining_fine_restaurant_1796214925937', IMAGES.fineDining],
  ['spa_ayurvedic_sanctuary_1796214925973', IMAGES.spaSanctuary],
];

function unwrap(res) {
  return res?.data?.data ?? res?.data;
}

export function websiteImageUrl(url) {
  if (!url || /^https?:\/\//i.test(url) || url.startsWith('data:')) return url || '';
  for (const [token, assetUrl] of PRESET_IMAGE_ENTRIES) {
    if (url.includes(token)) return assetUrl;
  }
  if (url.startsWith('/assets/') || url.startsWith('/src/assets/')) return url;
  if (url.startsWith('/api/')) {
    const baseUrl = publicClient.defaults.baseURL || '/api';
    return /^https?:\/\//i.test(baseUrl) ? new URL(url, baseUrl).toString() : url;
  }
  const baseUrl = publicClient.defaults.baseURL || '/api';
  return `${baseUrl.replace(/\/$/, '')}/${url.replace(/^\/+/, '')}`;
}

// ==================== PUBLIC API (NO AUTH) ====================
export const publicApi = {
  getHotels: async (params = {}) => unwrap(await publicClient.get('/public/hotels', { params })),
  getHotelBySlug: async (slug) => unwrap(await publicClient.get(`/public/hotels/${slug}`)),
  getRoomCategories: async (propertyId) =>
    unwrap(await publicClient.get(`/public/hotels/${propertyId}/room-categories`)),
  getAvailability: async (propertyId, params) =>
    unwrap(await publicClient.get(`/public/hotels/${propertyId}/availability`, { params })),
  getServices: async (propertyId) =>
    unwrap(await publicClient.get(`/public/hotels/${propertyId}/services`)),
  getHotelMenus: async (propertyId, params = {}) =>
    unwrap(await publicClient.get(`/public/hotels/${propertyId}/menus`, { params })),
  getCoupons: async (propertyId) =>
    unwrap(await publicClient.get(`/public/hotels/${propertyId}/coupons`)),
  validateCoupon: async (propertyId, payload) =>
    unwrap(await publicClient.post(`/public/hotels/${propertyId}/coupons/validate`, payload)),
  getWebsiteContent: async (propertyId) =>
    unwrap(await publicClient.get(`/public/hotels/${propertyId}/website-content`)),
  createGuestBooking: async (propertyId, payload) =>
    unwrap(await publicClient.post(`/public/hotels/${propertyId}/bookings`, payload)),
  createTableReservation: async (propertyId, payload) =>
    unwrap(await publicClient.post(`/public/hotels/${propertyId}/table-reservations`, payload)),
};

// ==================== AUTH API ====================
export const authApi = {
  registerCustomer: async (payload) => unwrap(await customerClient.post('/auth/register', payload)),
  loginWithClient: async (client, payload) => unwrap(await client.post('/auth/login', payload)),
  logoutWithClient: async (client) => unwrap(await client.post('/auth/logout')),
  getMeWithClient: async (client) => unwrap(await client.get('/auth/me')),
  forgotPassword: async (email) =>
    unwrap(await publicClient.post('/auth/forgot-password', { email })),
  resetPassword: async (payload) =>
    unwrap(await publicClient.post('/auth/reset-password', payload)),
  verifyEmail: async (token) => unwrap(await publicClient.post('/auth/verify-email', { token })),
  resendVerification: async (email) =>
    unwrap(await publicClient.post('/auth/resend-verification', { email })),
};

// ==================== CUSTOMER API ====================
export const customerApi = {
  getProfile: async () => unwrap(await customerClient.get('/users/profile')),
  updateProfile: async (payload) => unwrap(await customerClient.put('/users/profile', payload)),
  createBooking: async (payload) => unwrap(await customerClient.post('/customer/bookings', payload)),
  getBookings: async (params = {}) =>
    unwrap(await customerClient.get('/customer/bookings', { params: { limit: 100, ...params } })),
  getBooking: async (id) => unwrap(await customerClient.get(`/customer/bookings/${id}`)),
  cancelBooking: async (id, reason = '') =>
    unwrap(await customerClient.post(`/customer/bookings/${id}/cancel`, { reason })),
  getBookingPayments: async (bookingId) =>
    unwrap(await customerClient.get(`/customer/bookings/${bookingId}/payments`)),
  getBookingInvoice: async (bookingId) =>
    unwrap(await customerClient.get(`/customer/bookings/${bookingId}/invoice`)),
  getBookingFolio: async (bookingId) =>
    unwrap(await customerClient.get(`/customer/bookings/${bookingId}/folio`)),
  recordPayment: async (payload) => unwrap(await customerClient.post('/payments', payload)),
  validateCoupon: async (payload) => unwrap(await customerClient.post('/coupons/validate', payload)),
  getNotifications: async (params = {}) =>
    unwrap(await customerClient.get('/customer/notifications', { params: { limit: 100, ...params } })),
  markNotificationRead: async (id) => unwrap(await customerClient.patch(`/customer/notifications/${id}/read`)),
  markAllNotificationsRead: async () => unwrap(await customerClient.patch('/customer/notifications/read-all')),
  getTableReservations: async (params = {}) =>
    unwrap(await customerClient.get('/customer/table-reservations', { params: { limit: 100, ...params } })),
  createTableReservation: async (payload) =>
    unwrap(await customerClient.post('/customer/table-reservations', payload)),
  cancelTableReservation: async (id, reason = '') =>
    unwrap(await customerClient.post(`/customer/table-reservations/${id}/cancel`, { reason })),
  getRoomServiceEligibleBookings: async () =>
    unwrap(await customerClient.get('/customer/room-service/eligible-bookings')),
  getRoomServiceOrders: async (params = {}) =>
    unwrap(await customerClient.get('/customer/room-service/orders', { params: { limit: 50, ...params } })),
  createRoomServiceOrder: async (payload) =>
    unwrap(await customerClient.post('/customer/room-service/orders', payload)),
  cancelRoomServiceOrder: async (id, reason = '') =>
    unwrap(await customerClient.post(`/customer/room-service/orders/${id}/cancel`, { reason })),
};

// ==================== HOTEL ADMIN API ====================
export const adminApi = {
  getMyProfile: async () => unwrap(await adminClient.get('/users/profile')),
  updateMyProfile: async (payload) => unwrap(await adminClient.put('/users/profile', payload)),

  getTenants: async () => unwrap(await adminClient.get('/tenants')),
  updateTenant: async (tenantId, payload) =>
    unwrap(await adminClient.put(`/tenants/${tenantId}`, payload)),

  getBranches: async (params = {}) =>
    unwrap(await adminClient.get('/branches', { params: { limit: 100, ...params } })),
  createBranch: async (payload) => unwrap(await adminClient.post('/branches', payload)),
  updateBranch: async (branchId, payload) =>
    unwrap(await adminClient.put(`/branches/${branchId}`, payload)),

  getHotelProfiles: async (params = {}) =>
    unwrap(await adminClient.get('/hotel-profile', { params: { limit: 50, ...params } })),
  saveHotelProfile: async (payload, branchId) =>
    unwrap(
      await adminClient.put('/hotel-profile', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  getWebsiteContent: async (params = {}) =>
    unwrap(await adminClient.get('/website-content', { params: { limit: 100, ...params } })),
  createWebsiteContent: async (payload) =>
    unwrap(await adminClient.post('/website-content', payload)),
  updateWebsiteContent: async (id, payload) =>
    unwrap(await adminClient.put(`/website-content/${id}`, payload)),
  archiveWebsiteContent: async (id) =>
    unwrap(await adminClient.delete(`/website-content/${id}`)),
  uploadWebsiteImages: async (files) => {
    const formData = new FormData();
    for (const file of files) formData.append('images', file);
    return unwrap(
      await adminClient.post('/website-content/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
  },
  getWebsiteAssetPreview: async (url) => {
    const filename = url.split('/').pop();
    const response = await adminClient.get(`/website-content/assets/${filename}`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(response.data);
  },

  getPlans: async () => unwrap(await adminClient.get('/plans', { params: { limit: 100 } })),
  getSubscriptions: async () =>
    unwrap(await adminClient.get('/subscriptions', { params: { limit: 50 } })),

  getRoomCategories: async (params = {}) =>
    unwrap(await adminClient.get('/room-categories', { params: { limit: 100, ...params } })),
  createRoomCategory: async (payload, branchId) =>
    unwrap(
      await adminClient.post('/room-categories', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  updateRoomCategory: async (id, payload) =>
    unwrap(await adminClient.put(`/room-categories/${id}`, payload)),
  deleteRoomCategory: async (id) => unwrap(await adminClient.delete(`/room-categories/${id}`)),

  getRooms: async (params = {}) =>
    unwrap(await adminClient.get('/rooms', { params: { limit: 100, ...params } })),
  createRoom: async (payload, branchId) =>
    unwrap(
      await adminClient.post('/rooms', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  updateRoom: async (id, payload) => unwrap(await adminClient.put(`/rooms/${id}`, payload)),
  updateRoomStatus: async (id, status) =>
    unwrap(await adminClient.patch(`/rooms/${id}/status`, { status })),
  deleteRoom: async (id) => unwrap(await adminClient.delete(`/rooms/${id}`)),

  getRates: async (params = {}) =>
    unwrap(await adminClient.get('/rates', { params: { limit: 100, ...params } })),
  createRate: async (payload, branchId) =>
    unwrap(
      await adminClient.post('/rates', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  updateRate: async (id, payload) => unwrap(await adminClient.put(`/rates/${id}`, payload)),
  deleteRate: async (id) => unwrap(await adminClient.delete(`/rates/${id}`)),

  getCoupons: async (params = {}) =>
    unwrap(await adminClient.get('/coupons', { params: { limit: 100, ...params } })),
  createCoupon: async (payload) => unwrap(await adminClient.post('/coupons', payload)),
  updateCoupon: async (id, payload) => unwrap(await adminClient.put(`/coupons/${id}`, payload)),
  deleteCoupon: async (id) => unwrap(await adminClient.delete(`/coupons/${id}`)),

  getBookings: async (params = {}) =>
    unwrap(await adminClient.get('/bookings', { params: { limit: 100, ...params } })),
  getBooking: async (id) => unwrap(await adminClient.get(`/bookings/${id}`)),
  getBookingsCalendar: async (params = {}) =>
    unwrap(await adminClient.get('/bookings/calendar', { params })),
  checkAvailability: async (params = {}, branchId) =>
    unwrap(
      await adminClient.get('/bookings/availability', {
        params,
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  createBooking: async (payload, branchId) =>
    unwrap(
      await adminClient.post('/bookings', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  updateBooking: async (id, payload) => unwrap(await adminClient.put(`/bookings/${id}`, payload)),
  updateBookingStatus: async (id, status) =>
    unwrap(await adminClient.patch(`/bookings/${id}/status`, { status })),
  cancelBooking: async (id, reason = '') =>
    unwrap(await adminClient.post(`/bookings/${id}/cancel`, { reason })),

  getArrivals: async (params = {}) => unwrap(await adminClient.get('/frontdesk/arrivals', { params })),
  getDepartures: async (params = {}) =>
    unwrap(await adminClient.get('/frontdesk/departures', { params })),
  checkIn: async (bookingId, payload = {}) =>
    unwrap(await adminClient.post(`/frontdesk/${bookingId}/check-in`, payload)),
  checkOut: async (bookingId, payload = {}) =>
    unwrap(await adminClient.post(`/frontdesk/${bookingId}/check-out`, payload)),

  getGuests: async (params = {}) =>
    unwrap(await adminClient.get('/guests', { params: { limit: 100, ...params } })),
  createGuest: async (payload) => unwrap(await adminClient.post('/guests', payload)),
  updateGuest: async (id, payload) => unwrap(await adminClient.put(`/guests/${id}`, payload)),
  updateGuestStatus: async (id, status) =>
    unwrap(await adminClient.patch(`/guests/${id}/status`, { status })),

  getPayments: async (params = {}) =>
    unwrap(await adminClient.get('/payments', { params: { limit: 100, ...params } })),
  createPayment: async (payload) => unwrap(await adminClient.post('/payments', payload)),
  refundPayment: async (id, payload) =>
    unwrap(await adminClient.post(`/payments/${id}/refund`, payload)),
  cancelRefund: async (id, payload = {}) =>
    unwrap(await adminClient.post(`/payments/${id}/cancel-refund`, payload)),

  getInvoices: async (params = {}) =>
    unwrap(await adminClient.get('/invoices', { params: { limit: 100, ...params } })),
  createInvoice: async (bookingId) => unwrap(await adminClient.post('/invoices', { bookingId })),
  getFolios: async (params = {}) =>
    unwrap(await adminClient.get('/folios', { params: { limit: 100, ...params } })),
  addFolioCharge: async (folioId, payload) =>
    unwrap(await adminClient.post(`/folios/${folioId}/charges`, payload)),

  getHousekeepingTasks: async (params = {}) =>
    unwrap(await adminClient.get('/housekeeping/tasks', { params: { limit: 100, ...params } })),
  createHousekeepingTask: async (payload, branchId) =>
    unwrap(
      await adminClient.post('/housekeeping/tasks', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  updateHousekeepingTask: async (id, payload) =>
    unwrap(await adminClient.put(`/housekeeping/tasks/${id}`, payload)),
  updateHousekeepingStatus: async (id, payload) =>
    unwrap(await adminClient.patch(`/housekeeping/tasks/${id}/status`, payload)),

  getMaintenanceRequests: async (params = {}) =>
    unwrap(await adminClient.get('/maintenance', { params: { limit: 100, ...params } })),
  createMaintenanceRequest: async (payload, branchId) =>
    unwrap(
      await adminClient.post('/maintenance', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  updateMaintenanceRequest: async (id, payload) =>
    unwrap(await adminClient.put(`/maintenance/${id}`, payload)),
  updateMaintenanceStatus: async (id, status) =>
    unwrap(await adminClient.patch(`/maintenance/${id}/status`, { status })),

  getStaff: async (params = {}) =>
    unwrap(await adminClient.get('/staff', { params: { limit: 100, ...params } })),
  createStaff: async (payload) => unwrap(await adminClient.post('/staff', payload)),
  updateStaff: async (id, payload) => unwrap(await adminClient.put(`/staff/${id}`, payload)),
  updateStaffStatus: async (id, status) =>
    unwrap(await adminClient.patch(`/staff/${id}/status`, { status })),
  getStaffModules: async () => unwrap(await adminClient.get('/staff/modules')),
  updateStaffModules: async (id, allowedModules) =>
    unwrap(await adminClient.put(`/staff/${id}/modules`, { allowedModules })),
  getRoles: async (params = {}) =>
    unwrap(await adminClient.get('/roles', { params: { limit: 100, ...params } })),

  getServices: async (params = {}) =>
    unwrap(await adminClient.get('/services', { params: { limit: 100, ...params } })),
  getMenuCategories: async (params = {}) =>
    unwrap(await adminClient.get('/menus/categories', { params: { limit: 100, ...params } })),
  createMenuCategory: async (payload, branchId) =>
    unwrap(await adminClient.post('/menus/categories', payload, {
      headers: branchId ? { 'x-branch-id': branchId } : {},
    })),
  updateMenuCategory: async (id, payload) =>
    unwrap(await adminClient.put(`/menus/categories/${id}`, payload)),
  archiveMenuCategory: async (id) =>
    unwrap(await adminClient.delete(`/menus/categories/${id}`)),
  getMenuItems: async (params = {}) =>
    unwrap(await adminClient.get('/menus/items', { params: { limit: 100, ...params } })),
  createMenuItem: async (payload, branchId) =>
    unwrap(await adminClient.post('/menus/items', payload, {
      headers: branchId ? { 'x-branch-id': branchId } : {},
    })),
  updateMenuItem: async (id, payload) =>
    unwrap(await adminClient.put(`/menus/items/${id}`, payload)),
  archiveMenuItem: async (id) =>
    unwrap(await adminClient.delete(`/menus/items/${id}`)),
  restoreMenuItem: async (id) =>
    unwrap(await adminClient.patch(`/menus/items/${id}/restore`)),
  uploadMenuImages: async (files, branchId) => {
    const formData = new FormData();
    for (const file of files) formData.append('images', file);
    return unwrap(await adminClient.post('/menus/uploads', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        ...(branchId ? { 'x-branch-id': branchId } : {}),
      },
    }));
  },
  createService: async (payload, branchId) =>
    unwrap(
      await adminClient.post('/services', payload, {
        headers: branchId ? { 'x-branch-id': branchId } : {},
      })
    ),
  updateService: async (id, payload) => unwrap(await adminClient.put(`/services/${id}`, payload)),
  deleteService: async (id) => unwrap(await adminClient.delete(`/services/${id}`)),

  getServiceOrders: async (params = {}) =>
    unwrap(await adminClient.get('/service-orders', { params: { limit: 100, ...params } })),
  createServiceOrder: async (payload) => unwrap(await adminClient.post('/service-orders', payload)),
  updateServiceOrderStatus: async (id, status) =>
    unwrap(await adminClient.patch(`/service-orders/${id}/status`, { status })),
  getTableReservations: async (params = {}) =>
    unwrap(await adminClient.get('/service-orders/table-reservations', { params: { limit: 100, ...params } })),
  updateTableReservationStatus: async (id, status, adminNote = '') =>
    unwrap(await adminClient.patch(`/service-orders/table-reservations/${id}/status`, { status, adminNote })),

  // Dining tables, reservations assignment, room-service & restaurant orders, and restaurant billing
  getDiningTables: async (params = {}) =>
    unwrap(await adminClient.get('/dining/tables', { params })),
  createDiningTable: async (payload) =>
    unwrap(await adminClient.post('/dining/tables', payload)),
  updateDiningTable: async (id, payload) =>
    unwrap(await adminClient.put(`/dining/tables/${id}`, payload)),
  deleteDiningTable: async (id) =>
    unwrap(await adminClient.delete(`/dining/tables/${id}`)),
  updateTableReservationDetails: async (id, payload) =>
    unwrap(await adminClient.patch(`/dining/reservations/${id}`, payload)),

  getDiningOrders: async (params = {}) =>
    unwrap(await adminClient.get('/dining/orders', { params: { limit: 50, ...params } })),
  createRestaurantOrder: async (payload) =>
    unwrap(await adminClient.post('/dining/orders/restaurant', payload)),
  createAdminRoomServiceOrder: async (payload) =>
    unwrap(await adminClient.post('/dining/orders/room-service', payload)),
  updateDiningOrderStatus: async (id, status, note = '') =>
    unwrap(await adminClient.patch(`/dining/orders/${id}/status`, { status, note })),
  getRestaurantBills: async (params = {}) =>
    unwrap(await adminClient.get('/dining/bills', { params: { limit: 50, ...params } })),
  getRestaurantBill: async (id) =>
    unwrap(await adminClient.get(`/dining/bills/${id}`)),
  payRestaurantBill: async (id, payload) =>
    unwrap(await adminClient.post(`/dining/bills/${id}/pay`, payload)),

  getNotifications: async (params = {}) =>
    unwrap(await adminClient.get('/notifications', { params: { limit: 100, ...params } })),
  markNotificationRead: async (id) => unwrap(await adminClient.patch(`/notifications/${id}/read`)),
  markAllNotificationsRead: async () => unwrap(await adminClient.patch('/notifications/read-all')),

  getDashboardReport: async (params = {}) =>
    unwrap(await adminClient.get('/reports/dashboard', { params })),
  exportReportCsv: async (params = {}) => {
    const res = await adminClient.get('/reports/export', {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    });
    return res.data;
  },
};
