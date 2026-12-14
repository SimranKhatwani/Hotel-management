import { apiRequest, fetchAssetDataUri } from './apiClient';

export const authApi = {
  login: (email, password) => apiRequest({ method: 'POST', url: '/auth/login', data: { email, password } }),
  register: (data) => apiRequest({ method: 'POST', url: '/auth/register', data }),
  forgotPassword: (email) => apiRequest({ method: 'POST', url: '/auth/forgot-password', data: { email } }),
  resetPassword: (token, password) => apiRequest({ method: 'POST', url: '/auth/reset-password', data: { token, password } }),
  verifyEmail: (token) => apiRequest({ method: 'POST', url: '/auth/verify-email', data: { token } }),
  me: () => apiRequest({ method: 'GET', url: '/auth/me' }),
  logout: (refreshToken) => apiRequest({ method: 'POST', url: '/auth/logout', data: { refreshToken } }),
};

export const hotelApi = {
  hotels: (params = {}) => apiRequest({ method: 'GET', url: '/public/hotels', params }),
  hotel: (slug) => apiRequest({ method: 'GET', url: `/public/hotels/${encodeURIComponent(slug)}` }),
  categories: (propertyId) => apiRequest({ method: 'GET', url: `/public/hotels/${propertyId}/room-categories` }),
  availability: (propertyId, params) => apiRequest({ method: 'GET', url: `/public/hotels/${propertyId}/availability`, params }),
  services: (propertyId) => apiRequest({ method: 'GET', url: `/public/hotels/${propertyId}/services` }),
  coupons: (propertyId) => apiRequest({ method: 'GET', url: `/public/hotels/${propertyId}/coupons` }),
  validateCoupon: (propertyId, data) => apiRequest({ method: 'POST', url: `/public/hotels/${propertyId}/coupons/validate`, data }),
  websiteContent: (propertyId, params = {}) => apiRequest({ method: 'GET', url: `/public/hotels/${propertyId}/website-content`, params }),
  hotelMenus: (propertyId, params = {}) => apiRequest({ method: 'GET', url: `/public/hotels/${propertyId}/menus`, params }),
  createBooking: (data) => apiRequest({ method: 'POST', url: '/customer/bookings', data }),
  myBookings: (params = {}) => apiRequest({ method: 'GET', url: '/customer/bookings', params }),
  booking: (id) => apiRequest({ method: 'GET', url: `/customer/bookings/${id}` }),
  cancelBooking: (id, reason) => apiRequest({ method: 'POST', url: `/customer/bookings/${id}/cancel`, data: { reason } }),
  invoice: (id) => apiRequest({ method: 'GET', url: `/customer/bookings/${id}/invoice` }),
  payments: (id) => apiRequest({ method: 'GET', url: `/customer/bookings/${id}/payments` }),
  profile: () => apiRequest({ method: 'GET', url: '/users/profile' }),
  updateProfile: (data) => apiRequest({ method: 'PUT', url: '/users/profile', data }),
  createPayment: (bookingId, amount, method = 'UPI') =>
    apiRequest({ method: 'POST', url: '/payments', data: { bookingId, amount, method } }),
  payAtHotel: (bookingId, amount) => apiRequest({ method: 'POST', url: '/payments', data: { bookingId, amount, method: 'PAY_AT_HOTEL' } }),
  notifications: (params = {}) => apiRequest({ method: 'GET', url: '/customer/notifications', params: { limit: 100, ...params } }),
  markNotificationRead: (id) => apiRequest({ method: 'PATCH', url: `/customer/notifications/${id}/read` }),
  markAllNotificationsRead: () => apiRequest({ method: 'PATCH', url: '/customer/notifications/read-all' }),
  tableReservations: (params = {}) => apiRequest({ method: 'GET', url: '/customer/table-reservations', params: { limit: 100, ...params } }),
  createTableReservation: (data) => apiRequest({ method: 'POST', url: '/customer/table-reservations', data }),
  cancelTableReservation: (id, reason = '') => apiRequest({ method: 'POST', url: `/customer/table-reservations/${id}/cancel`, data: { reason } }),
  roomServiceEligibleBookings: () => apiRequest({ method: 'GET', url: '/customer/room-service/eligible-bookings' }),
  roomServiceOrders: (params = {}) => apiRequest({ method: 'GET', url: '/customer/room-service/orders', params: { limit: 50, ...params } }),
  createRoomServiceOrder: (data) => apiRequest({ method: 'POST', url: '/customer/room-service/orders', data }),
  cancelRoomServiceOrder: (id, reason = '') => apiRequest({ method: 'POST', url: `/customer/room-service/orders/${id}/cancel`, data: { reason } }),
};

export const staffApi = {
  dashboard: () => apiRequest({ method: 'GET', url: '/reports/dashboard' }),
  branches: () => apiRequest({ method: 'GET', url: '/branches', params: { limit: 100 } }),
  hotelProfiles: () => apiRequest({ method: 'GET', url: '/hotel-profile', params: { limit: 50 } }),
  saveHotelProfile: (data) => apiRequest({ method: 'PUT', url: '/hotel-profile', data }),

  roomCategories: (params = {}) => apiRequest({ method: 'GET', url: '/room-categories', params: { limit: 100, ...params } }),
  createRoomCategory: (data) => apiRequest({ method: 'POST', url: '/room-categories', data }),
  updateRoomCategory: (id, data) => apiRequest({ method: 'PUT', url: `/room-categories/${id}`, data }),
  deleteRoomCategory: (id) => apiRequest({ method: 'DELETE', url: `/room-categories/${id}` }),

  rooms: (params = {}) => apiRequest({ method: 'GET', url: '/rooms', params: { limit: 100, ...params } }),
  createRoom: (data) => apiRequest({ method: 'POST', url: '/rooms', data }),
  updateRoom: (id, data) => apiRequest({ method: 'PUT', url: `/rooms/${id}`, data }),
  updateRoomStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/rooms/${id}/status`, data: { status } }),
  deleteRoom: (id) => apiRequest({ method: 'DELETE', url: `/rooms/${id}` }),

  rates: (params = {}) => apiRequest({ method: 'GET', url: '/rates', params: { limit: 100, ...params } }),
  createRate: (data) => apiRequest({ method: 'POST', url: '/rates', data }),
  updateRate: (id, data) => apiRequest({ method: 'PUT', url: `/rates/${id}`, data }),
  deleteRate: (id) => apiRequest({ method: 'DELETE', url: `/rates/${id}` }),

  coupons: (params = {}) => apiRequest({ method: 'GET', url: '/coupons', params: { limit: 100, ...params } }),
  createCoupon: (data) => apiRequest({ method: 'POST', url: '/coupons', data }),
  updateCoupon: (id, data) => apiRequest({ method: 'PUT', url: `/coupons/${id}`, data }),
  deleteCoupon: (id) => apiRequest({ method: 'DELETE', url: `/coupons/${id}` }),

  bookings: (params = {}) => apiRequest({ method: 'GET', url: '/bookings', params: { limit: 100, ...params } }),
  bookingCalendar: (params = {}) => apiRequest({ method: 'GET', url: '/bookings/calendar', params }),
  checkAvailability: (params = {}) => apiRequest({ method: 'GET', url: '/bookings/availability', params }),
  createBooking: (data) => apiRequest({ method: 'POST', url: '/bookings', data }),
  updateBooking: (id, data) => apiRequest({ method: 'PUT', url: `/bookings/${id}`, data }),
  updateBookingStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/bookings/${id}/status`, data: { status } }),
  cancelBooking: (id, reason = '') => apiRequest({ method: 'POST', url: `/bookings/${id}/cancel`, data: { reason } }),

  arrivals: () => apiRequest({ method: 'GET', url: '/frontdesk/arrivals' }),
  departures: () => apiRequest({ method: 'GET', url: '/frontdesk/departures' }),
  checkIn: (id, data = {}) => apiRequest({ method: 'POST', url: `/frontdesk/${id}/check-in`, data }),
  checkOut: (id) => apiRequest({ method: 'POST', url: `/frontdesk/${id}/check-out` }),

  guests: (params = {}) => apiRequest({ method: 'GET', url: '/guests', params: { limit: 100, ...params } }),
  createGuest: (data) => apiRequest({ method: 'POST', url: '/guests', data }),
  updateGuest: (id, data) => apiRequest({ method: 'PUT', url: `/guests/${id}`, data }),
  updateGuestStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/guests/${id}/status`, data: { status } }),

  housekeeping: (params = {}) => apiRequest({ method: 'GET', url: '/housekeeping/tasks', params: { limit: 100, ...params } }),
  createHousekeepingTask: (data) => apiRequest({ method: 'POST', url: '/housekeeping/tasks', data }),
  updateHousekeepingStatus: (id, status) => apiRequest({
    method: 'PATCH',
    url: `/housekeeping/tasks/${id}/status`,
    data: { status, ...(String(status).toUpperCase() === 'COMPLETED' ? { inspectionPassed: true } : {}) },
  }),

  maintenance: (params = {}) => apiRequest({ method: 'GET', url: '/maintenance', params: { limit: 100, ...params } }),
  createMaintenanceRequest: (data) => apiRequest({ method: 'POST', url: '/maintenance', data }),
  updateMaintenanceStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/maintenance/${id}/status`, data: { status } }),

  services: (params = {}) => apiRequest({ method: 'GET', url: '/services', params: { limit: 100, ...params } }),
  createService: (data) => apiRequest({ method: 'POST', url: '/services', data }),
  updateService: (id, data) => apiRequest({ method: 'PUT', url: `/services/${id}`, data }),
  deleteService: (id) => apiRequest({ method: 'DELETE', url: `/services/${id}` }),

  serviceOrders: (params = {}) => apiRequest({ method: 'GET', url: '/service-orders', params: { limit: 100, ...params } }),
  createServiceOrder: (data) => apiRequest({ method: 'POST', url: '/service-orders', data }),
  updateServiceOrderStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/service-orders/${id}/status`, data: { status } }),
  tableReservations: (params = {}) => apiRequest({ method: 'GET', url: '/service-orders/table-reservations', params: { limit: 100, ...params } }),
  updateTableReservationStatus: (id, status, adminNote = '') => apiRequest({ method: 'PATCH', url: `/service-orders/table-reservations/${id}/status`, data: { status, adminNote } }),

  // Menus, Dining Tables, Restaurant Orders, Room Service Orders & Bills
  menuCategories: (params = {}) => apiRequest({ method: 'GET', url: '/menus/categories', params }),
  createMenuCategory: (data) => apiRequest({ method: 'POST', url: '/menus/categories', data }),
  updateMenuCategory: (id, data) => apiRequest({ method: 'PUT', url: `/menus/categories/${id}`, data }),
  menuItems: (params = {}) => apiRequest({ method: 'GET', url: '/menus/items', params }),
  createMenuItem: (data) => apiRequest({ method: 'POST', url: '/menus/items', data }),
  updateMenuItem: (id, data) => apiRequest({ method: 'PUT', url: `/menus/items/${id}`, data }),
  archiveMenuItem: (id) => apiRequest({ method: 'DELETE', url: `/menus/items/${id}` }),
  restoreMenuItem: (id) => apiRequest({ method: 'POST', url: `/menus/items/${id}/restore` }),

  diningTables: (params = {}) => apiRequest({ method: 'GET', url: '/dining/tables', params }),
  createDiningTable: (data) => apiRequest({ method: 'POST', url: '/dining/tables', data }),
  updateDiningTable: (id, data) => apiRequest({ method: 'PUT', url: `/dining/tables/${id}`, data }),
  deleteDiningTable: (id) => apiRequest({ method: 'DELETE', url: `/dining/tables/${id}` }),
  updateTableReservationDetails: (id, data) => apiRequest({ method: 'PATCH', url: `/dining/reservations/${id}`, data }),

  diningOrders: (params = {}) => apiRequest({ method: 'GET', url: '/dining/orders', params: { limit: 50, ...params } }),
  createRestaurantOrder: (data) => apiRequest({ method: 'POST', url: '/dining/orders/restaurant', data }),
  createAdminRoomServiceOrder: (data) => apiRequest({ method: 'POST', url: '/dining/orders/room-service', data }),
  updateDiningOrderStatus: (id, status, note = '') => apiRequest({ method: 'PATCH', url: `/dining/orders/${id}/status`, data: { status, note } }),
  restaurantBills: (params = {}) => apiRequest({ method: 'GET', url: '/dining/bills', params: { limit: 50, ...params } }),
  restaurantBill: (id) => apiRequest({ method: 'GET', url: `/dining/bills/${id}` }),
  payRestaurantBill: (id, data) => apiRequest({ method: 'POST', url: `/dining/bills/${id}/pay`, data }),

  payments: (params = {}) => apiRequest({ method: 'GET', url: '/payments', params: { limit: 100, ...params } }),
  createPayment: (data) => apiRequest({ method: 'POST', url: '/payments', data }),
  refundPayment: (id, data) => apiRequest({ method: 'POST', url: `/payments/${id}/refund`, data }),
  cancelRefund: (id, data = {}) => apiRequest({ method: 'POST', url: `/payments/${id}/cancel-refund`, data }),
  invoices: (params = {}) => apiRequest({ method: 'GET', url: '/invoices', params: { limit: 100, ...params } }),
  createInvoice: (bookingId) => apiRequest({ method: 'POST', url: '/invoices', data: { bookingId } }),
  folios: (params = {}) => apiRequest({ method: 'GET', url: '/folios', params: { limit: 100, ...params } }),
  addFolioCharge: (folioId, data) => apiRequest({ method: 'POST', url: `/folios/${folioId}/charges`, data }),

  staff: (params = {}) => apiRequest({ method: 'GET', url: '/staff', params: { limit: 100, ...params } }),
  createStaff: (data) => apiRequest({ method: 'POST', url: '/staff', data }),
  updateStaff: (id, data) => apiRequest({ method: 'PUT', url: `/staff/${id}`, data }),
  updateStaffStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/staff/${id}/status`, data: { status } }),
  staffModules: () => apiRequest({ method: 'GET', url: '/staff/modules' }),
  updateStaffModules: (id, allowedModules) => apiRequest({ method: 'PUT', url: `/staff/${id}/modules`, data: { allowedModules } }),
  roles: (params = {}) => apiRequest({ method: 'GET', url: '/roles', params: { limit: 100, ...params } }),

  notifications: (params = {}) => apiRequest({ method: 'GET', url: '/notifications', params: { limit: 100, ...params } }),
  markNotificationRead: (id) => apiRequest({ method: 'PATCH', url: `/notifications/${id}/read` }),
  markAllNotificationsRead: () => apiRequest({ method: 'PATCH', url: '/notifications/read-all' }),

  websiteContent: (params = {}) => apiRequest({ method: 'GET', url: '/website-content', params }),
  createWebsiteContent: (data) => apiRequest({ method: 'POST', url: '/website-content', data }),
  updateWebsiteContent: (id, data) => apiRequest({ method: 'PUT', url: `/website-content/${id}`, data }),
  archiveWebsiteContent: (id) => apiRequest({ method: 'DELETE', url: `/website-content/${id}` }),
  uploadWebsiteImages: (formData) => apiRequest({
    method: 'POST',
    url: '/website-content/uploads',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getWebsiteAssetPreview: (publicUrl) => {
    const filename = String(publicUrl || '').split('/').pop();
    return fetchAssetDataUri(`/website-content/assets/${encodeURIComponent(filename)}`);
  },
};