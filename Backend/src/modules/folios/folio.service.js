import { Booking, Folio, FolioCharge, Payment } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BOOKING_PAYMENT_STATUS,
  FOLIO_CHARGE_TYPES,
  FOLIO_STATUS,
  PAYMENT_STATUS,
  PAYMENT_TYPES,
} from '../../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../../utils/transactionHelper.js';

/**
 * Ensures a Folio exists for the given booking and recalculates charges, payments, and balance.
 */
export async function ensureAndRecalculateFolio(bookingId, session = null) {
  const booking = await Booking.findById(bookingId).session(session);
  if (!booking) throw new ApiError(404, 'Booking not found.');

  let folio = await Folio.findOne({ bookingId: booking._id }).session(session);
  if (!folio) {
    const initialRoomCharge = Number(
      Math.max(0, booking.subtotal - booking.discountAmount + booking.taxAmount).toFixed(2)
    );
    const [created] = await Folio.create(
      [
        {
          tenantId: booking.tenantId,
          propertyId: booking.propertyId,
          bookingId: booking._id,
          totalCharges: initialRoomCharge,
          totalPaid: 0,
          balance: initialRoomCharge,
          status: FOLIO_STATUS.OPEN,
        },
      ],
      sessionOpts(session)
    );
    folio = created;

    await FolioCharge.create(
      [
        {
          folioId: folio._id,
          chargeType: FOLIO_CHARGE_TYPES.ROOM,
          amount: initialRoomCharge,
          description: `Room stay (${booking.numberOfRooms} room(s), net after discount & tax)`,
          referenceId: booking._id,
        },
      ],
      sessionOpts(session)
    );
  }

  const [charges, payments] = await Promise.all([
    FolioCharge.find({ folioId: folio._id }).session(session).lean(),
    Payment.find({
      bookingId: booking._id,
      paymentType: { $ne: PAYMENT_TYPES.REFUND },
      status: {
        $in: [
          PAYMENT_STATUS.SUCCESS,
          PAYMENT_STATUS.PARTIALLY_REFUNDED,
          PAYMENT_STATUS.REFUNDED,
        ],
      },
    })
      .session(session)
      .lean(),
  ]);

  const totalCharges = Number(charges.reduce((sum, c) => sum + c.amount, 0).toFixed(2));
  const netPaid = Number(
    payments.reduce((sum, p) => sum + Math.max(0, p.amount - (p.refundedAmount || 0)), 0).toFixed(2)
  );
  const grossPaid = Number(payments.reduce((sum, p) => sum + p.amount, 0).toFixed(2));
  const totalRefunded = Number(
    payments.reduce((sum, p) => sum + (p.refundedAmount || 0), 0).toFixed(2)
  );
  const balance = Number((totalCharges - netPaid).toFixed(2));

  folio.totalCharges = totalCharges;
  folio.totalPaid = netPaid;
  folio.balance = balance;
  if (folio.status !== FOLIO_STATUS.CLOSED) {
    folio.status = balance <= 0 ? FOLIO_STATUS.SETTLED : FOLIO_STATUS.OPEN;
  }
  await folio.save(sessionOpts(session));

  // Sync booking paymentStatus accurately
  if (totalRefunded > 0 && netPaid === 0 && grossPaid > 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.REFUNDED;
  } else if (totalRefunded > 0 && netPaid > 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.PARTIALLY_REFUNDED;
  } else if (netPaid <= 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.UNPAID;
  } else if (balance <= 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.PAID;
  } else {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.PARTIALLY_PAID;
  }
  await booking.save(sessionOpts(session));

  return { folio, charges };
}

export async function addChargeToFolio({
  folioId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(folioId)) throw new ApiError(400, 'Invalid folio ID format.');

  const existingFolio = await Folio.findOne({ _id: folioId, tenantId }).lean();
  if (!existingFolio) throw new ApiError(404, 'Folio not found.');

  await assertPropertyAccess({
    propertyId: existingFolio.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  if (existingFolio.status === FOLIO_STATUS.CLOSED) {
    throw new ApiError(400, 'Cannot add charges to a closed folio.');
  }

  return withTransaction(async (session) => {
    await FolioCharge.create(
      [
        {
          folioId: existingFolio._id,
          chargeType: payload.chargeType.toUpperCase(),
          amount: Number(payload.amount),
          description: payload.description.trim(),
          referenceId: payload.referenceId || null,
        },
      ],
      sessionOpts(session)
    );

    const updated = await ensureAndRecalculateFolio(existingFolio.bookingId, session);
    return { folio: updated.folio.toJSON(), charges: updated.charges };
  });
}

export async function listFolios({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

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
  if (query.status) filter.status = query.status.toUpperCase();

  const [folios, total] = await Promise.all([
    Folio.find(filter)
      .populate({ path: 'bookingId', select: 'bookingNumber checkIn checkOut bookingStatus totalAmount' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Folio.countDocuments(filter),
  ]);

  return {
    folios,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getFolioById({ folioId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(folioId)) throw new ApiError(400, 'Invalid folio ID format.');

  const folio = await Folio.findOne({ _id: folioId, tenantId })
    .populate({ path: 'bookingId', select: 'bookingNumber checkIn checkOut bookingStatus totalAmount' })
    .lean();
  if (!folio) throw new ApiError(404, 'Folio not found.');

  await assertPropertyAccess({
    propertyId: folio.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const charges = await FolioCharge.find({ folioId: folio._id }).sort({ createdAt: 1 }).lean();
  return { folio, charges };
}

export async function getFolioByBooking({
  bookingId,
  tenantId = null,
  callerUser,
  callerRole = null,
  membership = null,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid bookingId format.');

  const bookingQuery =
    callerUser.accountType === ACCOUNT_TYPES.CUSTOMER
      ? { _id: bookingId, customerUserId: callerUser._id }
      : { _id: bookingId, tenantId };

  const booking = await Booking.findOne(bookingQuery).lean();
  if (!booking) throw new ApiError(404, 'Booking not found.');

  if (callerUser.accountType !== ACCOUNT_TYPES.CUSTOMER) {
    await assertPropertyAccess({
      propertyId: booking.propertyId,
      tenantId: booking.tenantId,
      callerUser,
      callerRole,
      membership,
    });
  }

  const { folio, charges } = await ensureAndRecalculateFolio(booking._id);
  return { folio: folio.toJSON(), charges };
}
