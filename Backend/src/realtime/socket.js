import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { env, normalizeOriginUrl, parseAllowedOrigins } from '../config/env.js';
import {
  BranchAssignment,
  Property,
  Role,
  TenantMembership,
  User,
} from '../models/index.js';
import {
  ACCOUNT_TYPES,
  ENTITY_STATUS,
  MEMBERSHIP_STATUS,
  SYSTEM_ROLE_CODES,
  USER_STATUS,
} from '../utils/constants.js';
import { verifyAccessToken } from '../utils/generateTokens.js';

let ioInstance = null;

function isOriginAllowed(requestOrigin, allowedOriginSet) {
  if (!requestOrigin) return true;
  try {
    const normalized = normalizeOriginUrl(requestOrigin);
    if (allowedOriginSet.has(normalized)) return true;
    if (env.NODE_ENV !== 'production') {
      const originUrl = new URL(normalized);
      if (['localhost', '127.0.0.1'].includes(originUrl.hostname)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Attaches authenticated Socket.IO server to the existing HTTP server.
 */
export function initSocketServer(httpServer) {
  if (ioInstance) return ioInstance;

  const configuredOrigins = parseAllowedOrigins(
    process.env.CLIENT_URL || env.CLIENT_URL,
    process.env.ALLOWED_ORIGINS || ''
  );
  const allowedOriginSet = new Set(configuredOrigins);

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (isOriginAllowed(origin, allowedOriginSet)) {
          return callback(null, true);
        }
        return callback(new Error(`Socket CORS blocked origin '${origin}'.`));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

      if (!rawToken) {
        return next(new Error('Authentication token required for live socket connection.'));
      }

      const decoded = verifyAccessToken(rawToken);
      if (!decoded?.sub) {
        return next(new Error('Invalid token payload.'));
      }

      const user = await User.findById(decoded.sub).select('-password').lean();
      if (!user || user.status !== USER_STATUS.ACTIVE) {
        return next(new Error('User account unavailable for socket connection.'));
      }

      socket.data.user = user;
      socket.data.tenantRooms = [];
      socket.data.propertyRooms = [];

      if (user.accountType === ACCOUNT_TYPES.TENANT_USER) {
        const requestedTenantId = socket.handshake.auth?.tenantId || null;
        if (requestedTenantId && !mongoose.isValidObjectId(requestedTenantId)) {
          return next(new Error('Invalid tenant scope for live socket connection.'));
        }
        const membershipFilter = {
          userId: user._id,
          membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
        };
        if (requestedTenantId) membershipFilter.tenantId = requestedTenantId;

        const memberships = await TenantMembership.find(membershipFilter).lean();
        for (const membership of memberships) {
          const role = await Role.findById(membership.roleId).select('code').lean();

          if (role?.code === SYSTEM_ROLE_CODES.TENANT_OWNER) {
            socket.data.tenantRooms.push(`tenant:${membership.tenantId.toString()}`);
            const props = await Property.find({
              tenantId: membership.tenantId,
              status: ENTITY_STATUS.ACTIVE,
            })
              .select('_id')
              .lean();
            for (const prop of props) {
              socket.data.propertyRooms.push(`property:${prop._id.toString()}`);
            }
          } else {
            const branches = await BranchAssignment.find({
              membershipId: membership._id,
              status: ENTITY_STATUS.ACTIVE,
            })
              .select('propertyId')
              .lean();
            for (const branch of branches) {
              socket.data.propertyRooms.push(`property:${branch.propertyId.toString()}`);
            }
          }
        }
      }

      return next();
    } catch (err) {
      return next(new Error(err?.message || 'Socket authentication failed.'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.user?._id?.toString();
    if (userId) {
      socket.join(`user:${userId}`);
    }
    for (const room of socket.data.tenantRooms || []) {
      socket.join(room);
    }
    for (const room of socket.data.propertyRooms || []) {
      socket.join(room);
    }
  });

  ioInstance = io;
  return ioInstance;
}

/**
 * Emits an event to a specific user's connected clients.
 */
export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

/**
 * Emits an event to property staff and tenant owners in a deduplicated multi-room broadcast.
 * Branch-restricted staff only join their assigned property room so branch isolation stays intact.
 */
export function emitToProperty({ tenantId = null, propertyId = null }, event, payload) {
  if (!ioInstance) return;
  const rooms = [];
  if (propertyId) rooms.push(`property:${propertyId.toString()}`);
  if (tenantId) rooms.push(`tenant:${tenantId.toString()}`);
  if (rooms.length > 0) {
    ioInstance.to(rooms).emit(event, payload);
  }
}
