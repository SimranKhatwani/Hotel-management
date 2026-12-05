import apiClient from './apiClient';

function unwrap(response) {
  return response?.data?.data ?? response?.data;
}

// ==================== AUTH & PROFILE ====================
export async function loginSuperAdminApi(credentials) {
  const res = await apiClient.post('/auth/login', credentials);
  return unwrap(res);
}

export async function fetchCurrentAuthUser() {
  const res = await apiClient.get('/auth/me');
  return unwrap(res);
}

export async function logoutAuthApi() {
  const res = await apiClient.post('/auth/logout');
  return unwrap(res);
}

export async function fetchMyProfile() {
  const res = await apiClient.get('/users/profile');
  return unwrap(res);
}

export async function updateMyProfile(payload) {
  const res = await apiClient.put('/users/profile', payload);
  return unwrap(res);
}

// ==================== PLATFORM USERS ====================
export async function listPlatformUsers(params = {}) {
  const res = await apiClient.get('/users', { params });
  return unwrap(res);
}

export async function updatePlatformUserStatus(userId, status) {
  const res = await apiClient.patch(`/users/${userId}/status`, { status });
  return unwrap(res);
}

// ==================== TENANTS ====================
export async function listTenants(params = {}) {
  const res = await apiClient.get('/tenants', { params });
  return unwrap(res);
}

export async function fetchTenantById(tenantId) {
  const res = await apiClient.get(`/tenants/${tenantId}`);
  return unwrap(res);
}

export async function onboardTenant(payload) {
  const res = await apiClient.post('/tenants/onboard', payload);
  return unwrap(res);
}

export async function updateTenant(tenantId, payload) {
  const res = await apiClient.put(`/tenants/${tenantId}`, payload);
  return unwrap(res);
}

export async function listTenantBranches(tenantId, params = {}) {
  const res = await apiClient.get('/branches', {
    params: { ...params, tenantId },
    headers: { 'x-tenant-id': tenantId },
  });
  return unwrap(res);
}

// ==================== SUBSCRIPTION PLANS ====================
export async function listPlans(params = {}) {
  const res = await apiClient.get('/plans', { params });
  return unwrap(res);
}

export async function fetchPlanById(planId) {
  const res = await apiClient.get(`/plans/${planId}`);
  return unwrap(res);
}

export async function createPlan(payload) {
  const res = await apiClient.post('/plans', payload);
  return unwrap(res);
}

export async function updatePlan(planId, payload) {
  const res = await apiClient.put(`/plans/${planId}`, payload);
  return unwrap(res);
}

export async function deactivatePlan(planId) {
  const res = await apiClient.delete(`/plans/${planId}`);
  return unwrap(res);
}

// ==================== SUBSCRIPTIONS ====================
export async function listSubscriptions(params = {}) {
  const res = await apiClient.get('/subscriptions', { params });
  return unwrap(res);
}

export async function fetchSubscriptionById(subscriptionId) {
  const res = await apiClient.get(`/subscriptions/${subscriptionId}`);
  return unwrap(res);
}

export async function createSubscription(payload) {
  const res = await apiClient.post('/subscriptions', payload);
  return unwrap(res);
}

export async function updateSubscription(subscriptionId, payload) {
  const res = await apiClient.put(`/subscriptions/${subscriptionId}`, payload);
  return unwrap(res);
}

// ==================== PLATFORM REPORTS ====================
export async function fetchDashboardReport(params = {}) {
  const res = await apiClient.get('/reports/dashboard', { params });
  return unwrap(res);
}

export async function fetchRevenueReport(params = {}) {
  const res = await apiClient.get('/reports/revenue', { params });
  return unwrap(res);
}

export async function fetchOccupancyReport(params = {}) {
  const res = await apiClient.get('/reports/occupancy', { params });
  return unwrap(res);
}

export async function fetchBookingsReport(params = {}) {
  const res = await apiClient.get('/reports/bookings', { params });
  return unwrap(res);
}

export async function fetchPaymentsReport(params = {}) {
  const res = await apiClient.get('/reports/payments', { params });
  return unwrap(res);
}

export async function fetchGstReport(params = {}) {
  const res = await apiClient.get('/reports/gst', { params });
  return unwrap(res);
}

export async function exportReportCsv(params = {}) {
  const res = await apiClient.get('/reports/export', {
    params: { ...params, format: 'csv' },
    responseType: 'blob',
  });
  return res.data;
}

// ==================== AUDIT LOGS ====================
export async function listAuditLogs(params = {}) {
  const res = await apiClient.get('/audit-logs', { params });
  return unwrap(res);
}
