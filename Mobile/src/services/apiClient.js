import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_BASE_URL, requireApiUrl } from '../config/apiConfig';

const ACCESS_KEY = 'hotel_mobile_access_token';
const REFRESH_KEY = 'hotel_mobile_refresh_token';
const SESSION_KEY = 'hotel_mobile_session';
let refreshPromise;

export const sessionStorage = {
  async read() {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  async save(session) {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  },
  async clear() {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(SESSION_KEY),
    ]);
  },
};

export async function saveTokens(accessToken, refreshToken) {
  if (accessToken) await SecureStore.setItemAsync(ACCESS_KEY, accessToken);
  if (refreshToken) await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
}

export const getRefreshToken = () => SecureStore.getItemAsync(REFRESH_KEY);

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json', 'x-client-platform': 'mobile' },
});

client.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(ACCESS_KEY);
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
          const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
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

export function getErrorMessage(error) {
  if (error?.response?.data?.errors?.length) {
    return error.response.data.errors[0].message || error.response.data.errors[0].msg;
  }
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.message === 'Network Error') return 'Cannot reach the hotel service. Check the API URL and network.';
  return error?.message || 'Something went wrong. Please try again.';
}