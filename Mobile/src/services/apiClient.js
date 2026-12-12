import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_BASE_URL, requireApiUrl } from '../config/apiConfig';

const ACCESS_KEY = 'hotel_mobile_access_token';
const REFRESH_KEY = 'hotel_mobile_refresh_token';
const SESSION_KEY = 'hotel_mobile_session';
let refreshPromise;

const tokenStorage = {
  get: (key) => Platform.OS === 'web'
    ? Promise.resolve(globalThis.sessionStorage?.getItem(key) || null)
    : SecureStore.getItemAsync(key),
  set: (key, value) => Platform.OS === 'web'
    ? Promise.resolve(globalThis.sessionStorage?.setItem(key, value))
    : SecureStore.setItemAsync(key, value),
  delete: (key) => Platform.OS === 'web'
    ? Promise.resolve(globalThis.sessionStorage?.removeItem(key))
    : SecureStore.deleteItemAsync(key),
};

export const sessionStorage = {
  async read() {
    const raw = await tokenStorage.get(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  async save(session) {
    await tokenStorage.set(SESSION_KEY, JSON.stringify(session));
  },
  async clear() {
    await Promise.all([
      tokenStorage.delete(ACCESS_KEY),
      tokenStorage.delete(REFRESH_KEY),
      tokenStorage.delete(SESSION_KEY),
    ]);
  },
};

export async function saveTokens(accessToken, refreshToken) {
  if (accessToken) await tokenStorage.set(ACCESS_KEY, accessToken);
  if (refreshToken) await tokenStorage.set(REFRESH_KEY, refreshToken);
}

export const getAccessToken = () => tokenStorage.get(ACCESS_KEY);
export const getRefreshToken = () => tokenStorage.get(REFRESH_KEY);

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json', 'x-client-platform': 'mobile' },
});

client.interceptors.request.use(async (config) => {
  const token = await tokenStorage.get(ACCESS_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;

  const session = await sessionStorage.read();
  const tenantId = session?.activeMembership?.tenant?._id;
  const branchId = session?.activeBranch?._id;
  if (tenantId) config.headers['x-tenant-id'] = tenantId;
  if (branchId) config.headers['x-branch-id'] = branchId;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const authRequest = /\/auth\/(login|register|refresh-token|logout)/.test(original?.url || '');
    if (error.response?.status !== 401 || !original || original._retried || authRequest) {
      return Promise.reject(error);
    }

    original._retried = true;
    try {
      if (!refreshPromise) {
        refreshPromise = (async () => {
          const refreshToken = await tokenStorage.get(REFRESH_KEY);
          if (!refreshToken) throw new Error('Session expired. Please sign in again.');
          const url = requireApiUrl();
          const response = await axios.post(
            `${url}/auth/refresh-token`,
            { refreshToken },
            { headers: { 'x-client-platform': 'mobile', 'Content-Type': 'application/json' }, timeout: 15000 }
          );
          const data = response.data?.data;
          if (!data?.accessToken || !data?.refreshToken) throw new Error('Session refresh failed.');
          await saveTokens(data.accessToken, data.refreshToken);
          return data.accessToken;
        })().finally(() => {
          refreshPromise = null;
        });
      }
      original.headers.Authorization = `Bearer ${await refreshPromise}`;
      return client(original);
    } catch (refreshError) {
      await sessionStorage.clear();
      return Promise.reject(refreshError);
    }
  }
);

export async function apiRequest(config) {
  requireApiUrl();
  const response = await client(config);
  return response.data?.data ?? response.data;
}

export async function fetchAssetDataUri(path) {
  requireApiUrl();
  const normalizedPath = path.startsWith('/api/') ? path.slice(4) : path;
  const response = await client.get(normalizedPath, { responseType: 'blob' });
  if (Platform.OS === 'web' && typeof URL !== 'undefined') {
    return { uri: URL.createObjectURL(response.data), revoke: true };
  }
  const reader = new FileReader();
  const dataUri = await new Promise((resolve, reject) => {
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(response.data);
  });
  return { uri: dataUri, revoke: false };
}

export function getErrorMessage(error) {
  if (error?.response?.data?.errors?.length) {
    return error.response.data.errors[0].message || error.response.data.errors[0].msg;
  }
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return 'The hotel service request timed out. Check your connection and try again.';
  }
  if (error?.message === 'Network Error' || error?.code === 'ERR_NETWORK') {
    return 'Cannot reach the hotel service. Check the API URL and network.';
  }
  const statusMessages = {
    401: 'Your session has expired. Please sign in again.',
    403: 'You do not have permission to perform this action.',
    404: 'The requested hotel service was not found.',
    500: 'The hotel service encountered a server error. Please try again later.',
  };
  if (statusMessages[error?.response?.status]) {
    return statusMessages[error.response.status];
  }
  return error?.message || 'Something went wrong. Please try again.';
}