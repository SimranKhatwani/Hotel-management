import crypto from 'node:crypto';
import { Booking, Invoice, Property } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ACCOUNT_TYPES, FOLIO_CHARGE_TYPES, INVOICE_STATUS } from '../../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../../utils/transactionHelper.js';
import { recordAuditLog } from '../auditLogs/audit.service.js';
import { ensureAndRecalculateFolio, round2 } from '../folios/folio.service.js';

function generateInvoiceNumber(propertyCode) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `INV-${propertyCode}-${datePart}-${randPart}`;
}

export async function generateOrFinalizeInvoice(
  {
    bookingId,
    tenantId = null,
    callerUser,
    callerRole = null,
    membership = null,
    finalize = true,
  },
  externalSession = null
) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid bookingId format.');

  const execute = async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      ...(tenantId ? { tenantId } : {}),
    }).session(session);

    if (!booking) throw new ApiError(404, 'Booking not found.');

    if (callerUser && callerUser.accountType !== ACCOUNT_TYPES.CUSTOMER) {
      await assertPropertyAccess({
        propertyId: booking.propertyId,
        tenantId: booking.tenantId,
        callerUser,
        callerRole,
        membership,
      });
    }

    const existing = await Invoice.findOne({ bookingId: booking._id }).session(session);
    if (existing && [INVOICE_STATUS.FINALIZED, INVOICE_STATUS.PAID].includes(existing.status)) {
      // Ensure paidAmount/balanceDue/status stay synchronized without posting duplicate charges or taxes
      const { folio } = await ensureAndRecalculateFolio(booking._id, session);
      const synced = await Invoice.findById(existing._id).session(session);
      return { invoice: synced.toJSON(), folio: folio.toJSON(), alreadyFinalized: true };
    }

    const property = await Property.findById(booking.propertyId).session(session).lean();
    const { folio, charges } = await ensureAndRecalculateFolio(booking._id, session);

    const extraCharges = charges.filter((c) => c.chargeType !== FOLIO_CHARGE_TYPES.ROOM);
    const extraBaseTotal = round2(
      extraCharges.reduce((sum, c) => {
        const base =
          c.baseAmount !== undefined && c.baseAmount !== null && (c.baseAmount > 0 || c.taxAmount > 0)
            ? c.baseAmount
            : c.amount;
        return sum + base;
      }, 0)
    );
    const extraTaxTotal = round2(
      extraCharges.reduce((sum, c) => sum + (c.taxAmount || 0), 0)
    );

    const subtotal = round2((booking.subtotal || 0) + extraBaseTotal);
    const discountAmount = round2(booking.discountAmount || 0);
    const taxAmount = round2((booking.taxAmount || 0) + extraTaxTotal);
    const grandTotal = round2(Math.max(0, subtotal - discountAmount + taxAmount));
    const paidAmount = round2(folio.totalPaid || 0);
    const balanceDue = round2(Math.max(0, grandTotal - paidAmount));

    const roomBaseAfterDiscount = round2(Math.max(0, (booking.subtotal || 0) - discountAmount));
    const lineItems = [
      {
        description: `Room Stay (${booking.bookingNumber}, ${booking.numberOfRooms} room(s))`,
        chargeType: FOLIO_CHARGE_TYPES.ROOM,
        baseAmount: roomBaseAfterDiscount,
        taxAmount: round2(booking.taxAmount || 0),
        amount: round2(roomBaseAfterDiscount + (booking.taxAmount || 0)),
      },
      ...extraCharges.map((c) => {
        const base =
          c.baseAmount !== undefined && c.baseAmount !== null && (c.baseAmount > 0 || c.taxAmount > 0)
            ? c.baseAmount
            : c.amount;
        return {
          description: c.description,
          chargeType: c.chargeType,
          baseAmount: round2(base),
          taxAmount: round2(c.taxAmount || 0),
          amount: round2(c.amount),
        };
      }),
    ];

    // Invoice is PAID only when finalized AND zero balance remains
    const invoiceStatus = !finalize
      ? INVOICE_STATUS.DRAFT
      : balanceDue <= 0
        ? INVOICE_STATUS.PAID
        : INVOICE_STATUS.FINALIZED;

    if (existing) {
      existing.subtotal = subtotal;
      existing.discountAmount = discountAmount;
      existing.taxAmount = taxAmount;
      existing.grandTotal = grandTotal;
      existing.paidAmount = paidAmount;
      existing.balanceDue = balanceDue;
      existing.lineItems = lineItems;
      existing.status = invoiceStatus;
      await existing.save(sessionOpts(session));
      return { invoice: existing.toJSON(), folio: folio.toJSON(), alreadyFinalized: false };
    }

    const [created] = await Invoice.create(
      [
        {
          tenantId: booking.tenantId,
          propertyId: booking.propertyId,
          bookingId: booking._id,
          invoiceNumber: generateInvoiceNumber(property?.code || 'HTL'),
          subtotal,
          discountAmount,
          taxAmount,
          grandTotal,
          paidAmount,
          balanceDue,
          lineItems,
          issueDate: new Date(),
          status: invoiceStatus,
          createdBy: callerUser?._id || null,
        },
      ],
      sessionOpts(session)
    );

    await recordAuditLog(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        userId: callerUser?._id || null,
        action: 'INVOICE_GENERATED',
        entityType: 'Invoice',
        entityId: created._id,
        metadata: {
          invoiceNumber: created.invoiceNumber,
          bookingId: booking._id,
          grandTotal: created.grandTotal,
          balanceDue: created.balanceDue,
        },
      },
      session
    );

    return { invoice: created.toJSON(), folio: folio.toJSON(), alreadyFinalized: false };
  };

  if (externalSession) {
    return execute(externalSession);
  }
  return withTransaction(execute);
}

export async function listInvoices({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;
  if (query.status) filter.status = query.status.toUpperCase();

  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .populate({ path: 'bookingId', select: 'bookingNumber checkIn checkOut guestId' })
      .sort({ issueDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Invoice.countDocuments(filter),
  ]);

  return {
    invoices,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getInvoiceById({ invoiceId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(invoiceId)) throw new ApiError(400, 'Invalid invoice ID format.');

  const invoice = await Invoice.findOne({ _id: invoiceId, tenantId })
    .populate({ path: 'bookingId', select: 'bookingNumber checkIn checkOut guestId' })
    .lean();
  if (!invoice) throw new ApiError(404, 'Invoice not found.');

  await assertPropertyAccess({
    propertyId: invoice.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { invoice };
}

export async function getInvoiceByBooking({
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

  const invoice = await Invoice.findOne({ bookingId: booking._id }).lean();
  if (!invoice) throw new ApiError(404, 'Invoice has not been generated for this booking yet.');

  return { invoice };
}
