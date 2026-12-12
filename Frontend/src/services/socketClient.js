import { io } from 'socket.io-client';
import { API_BASE_URL } from './apiClients';

function resolveSocketBaseUrl() {
  const configured = API_BASE_URL;
  if (/^https?:\/\//i.test(configured)) {
    return configured.replace(/\/api\/?$/i, '').replace(/\/$/, '');
  }
  return undefined;
}

/**
 * Opens an authenticated Socket.IO connection for live notifications & reservation updates.
 */
export function createRealtimeSocket({ token, tenantId = null }) {
  if (!token) return null;
  const baseUrl = resolveSocketBaseUrl();
  const options = {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    withCredentials: true,
    auth: tenantId ? { token, tenantId } : { token },
  };
  return baseUrl ? io(baseUrl, options) : io(options);
}
