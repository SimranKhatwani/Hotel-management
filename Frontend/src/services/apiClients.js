import axios from 'axios';

export function normalizeApiBaseUrl(rawUrl) {
  const value = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!value || value === '/') return '/api';

  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value);
    const pathname = url.pathname.replace(/\/+$/, '');
    url.pathname = pathname && !/\/api$/i.test(pathname) ? `${pathname}/api` : pathname || '/api';
    url.search = '';
    url.hash = '';
    return `${url.origin}${url.pathname}`;
  }

  return /\/api$/i.test(value) ? value : `${value}/api`;
}

const viteEnv = import.meta.env || {};
export const API_BASE_URL = normalizeApiBaseUrl(
  viteEnv.VITE_API_URL || viteEnv.VITE_API_BASE_URL
);

export const CUSTOMER_TOKEN_KEY = 'customer_access_token';
export const ADMIN_TOKEN_KEY = 'admin_access_token';
export const ADMIN_TENANT_KEY = 'admin_tenant_id';
export const ADMIN_BRANCH_KEY = 'admin_branch_id';

export function getStorageItem(key) {
  try {
    return window.sessionStorage.getItem(key) || window.localStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

export function setStorageToken(key, token, persist = true) {
  try {
    window.sessionStorage.removeItem(key);
    window.localStorage.removeItem(key);
    if (!token) return;
    if (persist) {
      window.localStorage.setItem(key, token);
    } else {
      window.sessionStorage.setItem(key, token);
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function setLocalValue(key, value) {
  try {
    if (value === null || value === undefined || value === '') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, String(value));
    }
  } catch {
    // Ignore storage errors
  }
}

export function extractErrorMessage(error, fallback = 'Request failed. Please try again.') {
  if (!error) return fallback;
  const data = error.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    const first = data.errors[0];
    return first?.message || first?.msg || data.message || fallback;
  }
  if (data?.message) return data.message;
  if (error.message === 'Network Error') {
    return 'Unable to reach the backend API. Check your connection and API URL.';
  }
  return error.message || fallback;
}

export const publicClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

function createAuthenticatedClient({ tokenKey, includeTenantHeaders = false, persistToken = true }) {
  let refreshPromise = null;

  const client = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    timeout: 30000,
    headers: { 'Content-Type': 'application/json' },
  });

  client.interceptors.request.use(
    (config) => {
      const token = getStorageItem(tokenKey);
      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      if (includeTenantHeaders) {
        const tenantId = getStorageItem(ADMIN_TENANT_KEY);
        const branchId = getStorageItem(ADMIN_BRANCH_KEY);
        if (tenantId && !config.headers['x-tenant-id']) {
          config.headers['x-tenant-id'] = tenantId;
        }
        if (branchId && !config.headers['x-branch-id']) {
          config.headers['x-branch-id'] = branchId;
        }
      }
      return config;
    },
    (err) => Promise.reject(err)
  );

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config;
      const status = error.response?.status;
      const url = original?.url || '';
      const isAuth =
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/refresh-token') ||
        url.includes('/auth/logout');

      if (status === 401 && original && !original._retry && !isAuth) {
        original._retry = true;
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh-token`, {}, { withCredentials: true, timeout: 15000 })
              .then((res) => {
                const nextToken = res?.data?.data?.accessToken;
                if (!nextToken) throw new Error('No access token returned');
                setStorageToken(tokenKey, nextToken, persistToken);
                return nextToken;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const nextToken = await refreshPromise;
          original.headers.Authorization = `Bearer ${nextToken}`;
          return client(original);
        } catch (refreshErr) {
          setStorageToken(tokenKey, null);
          return Promise.reject(refreshErr);
        }
      }

      return Promise.reject(error);
    }
  );

  return client;
}

export const customerClient = createAuthenticatedClient({
  tokenKey: CUSTOMER_TOKEN_KEY,
  includeTenantHeaders: false,
});

export const adminClient = createAuthenticatedClient({
  tokenKey: ADMIN_TOKEN_KEY,
  includeTenantHeaders: true,
  persistToken: false,
});
