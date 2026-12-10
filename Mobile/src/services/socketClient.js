import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/apiConfig';

export function resolveSocketUrl() {
  return API_BASE_URL.replace(/\/api\/?$/i, '').replace(/\/$/, '');
}

/**
 * Connects an authenticated Socket.IO client for live notifications and reservation sync.
 */
export function createMobileSocket({ token, tenantId = null }) {
  if (!token) return null;
  const socketUrl = resolveSocketUrl();
  return io(socketUrl, {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    auth: tenantId ? { token, tenantId } : { token },
  });
}
