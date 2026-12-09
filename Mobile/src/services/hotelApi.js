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
  createBooking: (data) => apiRequest({ method: 'POST', url: '/customer/bookings', data }),
  myBookings: (params = {}) => apiRequest({ method: 'GET', url: '/customer/bookings', params }),
  booking: (id) => apiRequest({ method: 'GET', url: `/customer/bookings/${id}` }),
  cancelBooking: (id, reason) => apiRequest({ method: 'POST', url: `/customer/bookings/${id}/cancel`, data: { reason } }),
  invoice: (id) => apiRequest({ method: 'GET', url: `/customer/bookings/${id}/invoice` }),
  payments: (id) => apiRequest({ method: 'GET', url: `/customer/bookings/${id}/payments` }),
  profile: () => apiRequest({ method: 'GET', url: '/users/profile' }),
  updateProfile: (data) => apiRequest({ method: 'PUT', url: '/users/profile', data }),
  payAtHotel: (bookingId, amount) => apiRequest({ method: 'POST', url: '/payments', data: { bookingId, amount, method: 'PAY_AT_HOTEL' } }),
};

export const staffApi = {
  dashboard: () => apiRequest({ method: 'GET', url: '/reports/dashboard' }),
  branches: () => apiRequest({ method: 'GET', url: '/branches' }),
  hotelProfiles: () => apiRequest({ method: 'GET', url: '/hotel-profile' }),
  roomCategories: (params = {}) => apiRequest({ method: 'GET', url: '/room-categories', params }),
  createRoomCategory: (data) => apiRequest({ method: 'POST', url: '/room-categories', data }),
  updateRoomCategory: (id, data) => apiRequest({ method: 'PUT', url: `/room-categories/${id}`, data }),
  deleteRoomCategory: (id) => apiRequest({ method: 'DELETE', url: `/room-categories/${id}` }),
  rates: (params = {}) => apiRequest({ method: 'GET', url: '/rates', params }),
  coupons: (params = {}) => apiRequest({ method: 'GET', url: '/coupons', params }),
  bookings: (params = {}) => apiRequest({ method: 'GET', url: '/bookings', params }),
  arrivals: () => apiRequest({ method: 'GET', url: '/frontdesk/arrivals' }),
  departures: () => apiRequest({ method: 'GET', url: '/frontdesk/departures' }),
  checkIn: (id, data = {}) => apiRequest({ method: 'POST', url: `/frontdesk/${id}/check-in`, data }),
  checkOut: (id) => apiRequest({ method: 'POST', url: `/frontdesk/${id}/check-out` }),
  rooms: () => apiRequest({ method: 'GET', url: '/rooms' }),
  guests: () => apiRequest({ method: 'GET', url: '/guests' }),
  housekeeping: () => apiRequest({ method: 'GET', url: '/housekeeping/tasks' }),
  maintenance: () => apiRequest({ method: 'GET', url: '/maintenance' }),
  services: (params = {}) => apiRequest({ method: 'GET', url: '/services', params }),
  serviceOrders: () => apiRequest({ method: 'GET', url: '/service-orders' }),
  payments: () => apiRequest({ method: 'GET', url: '/payments' }),
  invoices: (params = {}) => apiRequest({ method: 'GET', url: '/invoices', params }),
  folios: () => apiRequest({ method: 'GET', url: '/folios' }),
  staff: (params = {}) => apiRequest({ method: 'GET', url: '/staff', params }),
  notifications: () => apiRequest({ method: 'GET', url: '/notifications' }),
  markNotificationRead: (id) => apiRequest({ method: 'PATCH', url: `/notifications/${id}/read` }),
  updateHousekeepingStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/housekeeping/tasks/${id}/status`, data: { status } }),
  updateMaintenanceStatus: (id, status) => apiRequest({ method: 'PATCH', url: `/maintenance/${id}/status`, data: { status } }),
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