import { Guest, Notification, Tenant, User } from '../models/index.js';
import { emitToProperty, emitToUser } from '../realtime/socket.js';
import { ApiError } from '../utils/apiError.js';
import { ACCOUNT_TYPES, SYSTEM_ROLE_CODES, USER_STATUS } from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts } from '../utils/transactionHelper.js';
import { emailAdapter } from './adapters/email.adapter.js';
import { smsAdapter } from './adapters/sms.adapter.js';

export async function createNotification(
  {
    tenantId,
    propertyId = null,
    recipientUserId = null,
    audience = 'STAFF',
    eventType,
    template = null,
    title,
    message,
    entityType = null,
    entityId = null,
    idempotencyKey = null,
    recipientEmail = null,
    recipientPhone = null,
    templateData = {},
    simulateEmailError = false,
    simulateSmsError = false,
  },
  session = null
) {
  if (idempotencyKey) {
    const existing = await Notification.findOne({ idempotencyKey }).session(session);
    if (existing) {
      return existing;
    }
  }

  let targetRecipient = recipientUserId;
  if (!targetRecipient && audience !== 'CUSTOMER' && tenantId) {
    const tenant = await Tenant.findById(tenantId).select('ownerUserId').session(session).lean();
    targetRecipient = tenant?.ownerUserId || null;
  }

  const deliveries = [
    {
      channel: 'IN_APP',
      status: 'SENT',
      provider: 'DATABASE',
      messageId: null,
      recipient: targetRecipient ? targetRecipient.toString() : null,
      error: null,
      attemptedAt: new Date(),
    },
  ];

  const [notification] = await Notification.create(
    [
      {
        tenantId,
        propertyId,
        recipientUserId: targetRecipient,
        audience,
        eventType,
        title,
        message,
        entityType,
        entityId,
        idempotencyKey,
        deliveries,
      },
    ],
    sessionOpts(session)
  );

  let deliveriesUpdated = false;
  const resolvedTemplate = template || eventType;
  const enrichedTemplateData = { title, message, ...templateData };

  if (recipientEmail) {
    let emailRes;
    try {
      emailRes = await emailAdapter.sendEmail({
        to: recipientEmail,
        template: resolvedTemplate,
        data: enrichedTemplateData,
        simulateError: simulateEmailError,
      });
    } catch (err) {
      emailRes = {
        status: 'FAILED',
        provider: 'EMAIL_ADAPTER',
        messageId: null,
        error: err.message || 'Email adapter error',
      };
    }

    notification.deliveries.push({
      channel: 'EMAIL',
      status: emailRes.status,
      provider: emailRes.provider,
      messageId: emailRes.messageId || null,
      recipient: recipientEmail,
      error: emailRes.error || null,
      attemptedAt: new Date(),
    });
    deliveriesUpdated = true;
  }

  if (recipientPhone) {
    let smsRes;
    try {
      smsRes = await smsAdapter.sendSms({
        to: recipientPhone,
        template: resolvedTemplate,
        data: enrichedTemplateData,
        simulateError: simulateSmsError,
      });
    } catch (err) {
      smsRes = {
        status: 'FAILED',
        provider: 'SMS_ADAPTER',
        messageId: null,
        error: err.message || 'SMS adapter error',
      };
    }

    notification.deliveries.push({
      channel: 'SMS',
      status: smsRes.status,
      provider: smsRes.provider,
      messageId: smsRes.messageId || null,
      recipient: recipientPhone,
      error: smsRes.error || null,
      attemptedAt: new Date(),
    });
    deliveriesUpdated = true;
  }

  if (deliveriesUpdated) {
    await notification.save(sessionOpts(session));
  }

  const serialized = notification.toJSON();
  if (audience === 'CUSTOMER') {
    if (targetRecipient) {
      emitToUser(targetRecipient, 'notification:new', { notification: serialized });
    }
  } else {
    emitToProperty({ tenantId, propertyId }, 'notification:new', { notification: serialized });
  }

  return notification;
}

export async function resolveCustomerUserId({
  userId = null,
  booking = null,
  guestId = null,
  email = null,
  session = null,
}) {
  if (userId) return userId;
  if (booking?.customerUserId) return booking.customerUserId;
  if (booking?.createdBy) {
    const creator = await User.findOne({
      _id: booking.createdBy,
      accountType: ACCOUNT_TYPES.CUSTOMER,
      status: USER_STATUS.ACTIVE,
    })
      .select('_id')
      .session(session)
      .lean();
    if (creator) return creator._id;
  }

  const resolvedGuestId = guestId || booking?.guestId || null;
  let resolvedEmail = email ? String(email).trim().toLowerCase() : '';
  if (resolvedGuestId) {
    const guest = await Guest.findById(resolvedGuestId)
      .select('userId email')
      .session(session)
      .lean();
    if (guest?.userId) return guest.userId;
    if (!resolvedEmail && guest?.email) {
      resolvedEmail = String(guest.email).trim().toLowerCase();
    }
  }

  if (resolvedEmail) {
    const customer = await User.findOne({
      email: resolvedEmail,
      accountType: ACCOUNT_TYPES.CUSTOMER,
      status: USER_STATUS.ACTIVE,
    })
      .select('_id')
      .session(session)
      .lean();
    if (customer) return customer._id;
  }

  return null;
}

/**
 * Persists a customer-facing notification (when linked to a customer user) and emits live Socket.IO updates.
 */
export async function notifyCustomerAndBroadcast({
  tenantId,
  propertyId = null,
  userId = null,
  booking = null,
  guestId = null,
  email = null,
  eventType,
  title,
  message,
  entityType = null,
  entityId = null,
  idempotencyKey = null,
  socketEvent = null,
  socketPayload = null,
  session = null,
}) {
  const customerUserId = await resolveCustomerUserId({
    userId,
    booking,
    guestId,
    email,
    session,
  });

  if (customerUserId) {
    await createNotification(
      {
        tenantId,
        propertyId,
        recipientUserId: customerUserId,
        audience: 'CUSTOMER',
        eventType,
        title,
        message,
        entityType,
        entityId,
        idempotencyKey,
      },
      session
    );
  }

  if (socketEvent) {
    if (customerUserId) {
      emitToUser(customerUserId, socketEvent, socketPayload);
    }
    emitToProperty({ tenantId, propertyId }, socketEvent, socketPayload);
  }

  return customerUserId;
}

export async function listNotifications({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId, audience: { $ne: 'CUSTOMER' } };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) {
    filter.propertyId = branchFilter;
  }

  if (query.isRead !== undefined) {
    filter.isRead = query.isRead === 'true';
  }
  if (query.eventType) {
    filter.eventType = query.eventType.trim();
  }

  const [notifications, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
  ]);

  return {
    notifications,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function markNotificationRead({
  notificationId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(notificationId)) {
    throw new ApiError(400, 'Invalid notification ID format.');
  }

  const notification = await Notification.findOne({ _id: notificationId, tenantId });
  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  if (
    callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
    callerRole?.code !== SYSTEM_ROLE_CODES.TENANT_OWNER
  ) {
    if (!notification.propertyId) {
      throw new ApiError(403, 'Access denied: tenant-level notifications require owner access.');
    }
    await assertPropertyAccess({
      propertyId: notification.propertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return { notification: notification.toJSON() };
}

export async function markAllNotificationsRead({
  tenantId,
  callerUser,
  callerRole,
  membership,
  requestedPropertyId = null,
}) {
  const filter = { tenantId, audience: { $ne: 'CUSTOMER' }, isRead: false };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId,
  });

  if (branchFilter !== null) {
    filter.propertyId = branchFilter;
  }

  const result = await Notification.updateMany(filter, {
    $set: { isRead: true, readAt: new Date() },
  });

  return { modifiedCount: result.modifiedCount };
}

export async function listCustomerNotifications({ customerUserId, query = {} }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { recipientUserId: customerUserId, audience: 'CUSTOMER' };

  if (query.isRead !== undefined) {
    filter.isRead = query.isRead === 'true';
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientUserId: customerUserId, audience: 'CUSTOMER', isRead: false }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function markCustomerNotificationRead({ notificationId, customerUserId }) {
  if (!isValidObjectId(notificationId)) {
    throw new ApiError(400, 'Invalid notification ID format.');
  }

  const notification = await Notification.findOne({
    _id: notificationId,
    recipientUserId: customerUserId,
    audience: 'CUSTOMER',
  });
  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return { notification: notification.toJSON() };
}

export async function markAllCustomerNotificationsRead({ customerUserId }) {
  const result = await Notification.updateMany(
    { recipientUserId: customerUserId, audience: 'CUSTOMER', isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
}
