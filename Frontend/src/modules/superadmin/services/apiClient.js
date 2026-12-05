import axios from 'axios';

const ACCESS_TOKEN_KEY = 'sd_access_token';
const REMEMBER_ME_KEY = 'sd_remember_me';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

let sessionExpiredHandler = null;
let refreshPromise = null;

export function registerSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
  return () => {
    if (sessionExpiredHandler === handler) {
      sessionExpiredHandler = null;
    }
  };
}

export function getAccessToken() {
  try {
    return (
      window.sessionStorage.getItem(ACCESS_TOKEN_KEY) ||
      window.localStorage.getItem(ACCESS_TOKEN_KEY) ||
      null
    );
  } catch {
    return null;
  }
}

export function getRememberPreference() {
  try {
    return window.localStorage.getItem(REMEMBER_ME_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token, rememberMe) {
  try {
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);

    if (!token) {
      return;
    }

    if (typeof rememberMe === 'boolean') {
      window.localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
    }

    const shouldPersist =
      typeof rememberMe === 'boolean'
        ? rememberMe
        : window.localStorage.getItem(REMEMBER_ME_KEY) === 'true';

    if (shouldPersist) {
      window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    } else {
      window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearSuperAdminSession() {
  try {
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REMEMBER_ME_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function extractApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const responseData = error.response?.data;
  if (Array.isArray(responseData?.errors) && responseData.errors.length > 0) {
    const first = responseData.errors[0];
    return first?.message || first?.msg || responseData.message || fallback;
  }
  if (responseData?.message) {
    return responseData.message;
  }
  if (error.message === 'Network Error') {
    return 'Unable to reach the backend API server. Verify the backend is running on port 5000.';
  }
  return error.message || fallback;
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function refreshSuperAdminToken() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/auth/refresh-token`, {}, { withCredentials: true, timeout: 15000 })
      .then((res) => {
        const nextToken = res?.data?.data?.accessToken;
        if (!nextToken) {
          throw new Error('Refresh response did not include an access token.');
        }
        setAccessToken(nextToken);
        return nextToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || '';

    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/refresh-token') ||
      requestUrl.includes('/auth/logout');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        const nextToken = await refreshSuperAdminToken();
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        clearSuperAdminSession();
        if (sessionExpiredHandler) {
          sessionExpiredHandler();
        }
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
