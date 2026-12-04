import {
  Booking,
  Folio,
  Guest,
  HousekeepingTask,
  Invoice,
  Payment,
  Room,
} from '../../models/index.js';
import {
  BOOKING_STATUS,
  PAYMENT_STATUS,
  ROOM_STATUS,
} from '../../utils/constants.js';
import { getAccessibleBranchFilter } from '../../utils/rbacHelpers.js';

async function buildScopeMatch({ tenantId, callerUser, callerRole, membership, query }) {
  const match = { tenantId };
  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) {
    match.propertyId = branchFilter;
  }
  return match;
}

function addDateRangeFilter(match, field, fromDate, toDate) {
  if (fromDate || toDate) {
    match[field] = {};
    if (fromDate) match[field].$gte = new Date(fromDate);
    if (toDate) match[field].$lte = new Date(toDate);
  }
}

export async function getDashboardReport({ tenantId, callerUser, callerRole, membership, query }) {
  const scope = await buildScopeMatch({ tenantId, callerUser, callerRole, membership, query });

  const [
    bookingStats,
    paymentStats,
    roomStatusStats,
    outstandingFolioStats,
    housekeepingStats,
    guestCount,
  ] = await Promise.all([
    Booking.aggregate([
      { $match: scope },
      { $group: { _id: '$bookingStatus', count: { $sum: 1 }, totalValue: { $sum: '$totalAmount' } } },
    ]),
    Payment.aggregate([
      {
        $match: {
          ...scope,
          status: { $in: [PAYMENT_STATUS.SUCCESS, PAYMENT_STATUS.PARTIALLY_REFUNDED] },
        },
      },
      {
        $group: {
          _id: null,
          grossCollected: { $sum: '$amount' },
          totalRefunded: { $sum: '$refundedAmount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Room.aggregate([
      { $match: { ...scope, isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Folio.aggregate([
      { $match: { ...scope, balance: { $gt: 0 } } },
      { $group: { _id: null, totalOutstanding: { $sum: '$balance' }, openFolios: { $sum: 1 } } },
    ]),
    HousekeepingTask.aggregate([
      { $match: scope },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Guest.countDocuments({ tenantId }),
  ]);

  const paidRow = paymentStats[0] || { grossCollected: 0, totalRefunded: 0, count: 0 };
  const duesRow = outstandingFolioStats[0] || { totalOutstanding: 0, openFolios: 0 };

  return {
    bookingsByStatus: bookingStats,
    revenue: {
      grossCollected: Number(paidRow.grossCollected.toFixed(2)),
      totalRefunded: Number(paidRow.totalRefunded.toFixed(2)),
      netRevenue: Number((paidRow.grossCollected - paidRow.totalRefunded).toFixed(2)),
      paymentCount: paidRow.count,
    },
    roomsByStatus: roomStatusStats,
    outstandingDues: {
      totalOutstanding: Number(duesRow.totalOutstanding.toFixed(2)),
      openFolios: duesRow.openFolios,
    },
    housekeepingByStatus: housekeepingStats,
    totalGuests: guestCount,
  };
}

export async function getRevenueReport({ tenantId, callerUser, callerRole, membership, query }) {
  const scope = await buildScopeMatch({ tenantId, callerUser, callerRole, membership, query });
  const match = {
    ...scope,
    status: { $in: [PAYMENT_STATUS.SUCCESS, PAYMENT_STATUS.PARTIALLY_REFUNDED] },
  };
  addDateRangeFilter(match, 'paidAt', query.fromDate, query.toDate);

  const [byBranch, byMonth] = await Promise.all([
    Payment.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$propertyId',
          grossAmount: { $sum: '$amount' },
          refundedAmount: { $sum: '$refundedAmount' },
          transactions: { $sum: 1 },
        },
      },
      {
        $project: {
          propertyId: '$_id',
          grossAmount: 1,
          refundedAmount: 1,
          netRevenue: { $subtract: ['$grossAmount', '$refundedAmount'] },
          transactions: 1,
        },
      },
    ]),
    Payment.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            year: { $year: '$paidAt' },
            month: { $month: '$paidAt' },
          },
          netRevenue: { $sum: { $subtract: ['$amount', '$refundedAmount'] } },
          transactions: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
  ]);

  return { byBranch, byMonth };
}

export async function getOccupancyReport({ tenantId, callerUser, callerRole, membership, query }) {
  const scope = await buildScopeMatch({ tenantId, callerUser, callerRole, membership, query });

  const roomStats = await Room.aggregate([
    { $match: { ...scope, isDeleted: false } },
    {
      $group: {
        _id: '$propertyId',
        totalRooms: { $sum: 1 },
        occupiedRooms: {
          $sum: { $cond: [{ $eq: ['$status', ROOM_STATUS.OCCUPIED] }, 1, 0] },
        },
        reservedRooms: {
          $sum: { $cond: [{ $eq: ['$status', ROOM_STATUS.RESERVED] }, 1, 0] },
        },
        availableRooms: {
          $sum: { $cond: [{ $eq: ['$status', ROOM_STATUS.AVAILABLE] }, 1, 0] },
        },
        maintenanceRooms: {
          $sum: { $cond: [{ $eq: ['$status', ROOM_STATUS.MAINTENANCE] }, 1, 0] },
        },
      },
    },
    {
      $project: {
        propertyId: '$_id',
        totalRooms: 1,
        occupiedRooms: 1,
        reservedRooms: 1,
        availableRooms: 1,
        maintenanceRooms: 1,
        occupancyRatePercent: {
          $cond: [
            { $gt: ['$totalRooms', 0] },
            { $round: [{ $multiply: [{ $divide: ['$occupiedRooms', '$totalRooms'] }, 100] }, 2] },
            0,
          ],
        },
      },
    },
  ]);

  return { occupancyByBranch: roomStats };
}

export async function getBookingsReport({ tenantId, callerUser, callerRole, membership, query }) {
  const match = await buildScopeMatch({ tenantId, callerUser, callerRole, membership, query });
  addDateRangeFilter(match, 'checkIn', query.fromDate, query.toDate);

  const [byStatus, bySource, cancellationSummary] = await Promise.all([
    Booking.aggregate([
      { $match: match },
      { $group: { _id: '$bookingStatus', count: { $sum: 1 }, totalAmount: { $sum: '$totalAmount' } } },
    ]),
    Booking.aggregate([
      { $match: match },
      { $group: { _id: '$source', count: { $sum: 1 }, totalAmount: { $sum: '$totalAmount' } } },
    ]),
    Booking.aggregate([
      { $match: { ...match, bookingStatus: BOOKING_STATUS.CANCELLED } },
      { $group: { _id: '$propertyId', cancelledCount: { $sum: 1 }, cancelledValue: { $sum: '$totalAmount' } } },
    ]),
  ]);

  return { byStatus, bySource, cancellationSummary };
}

export async function getPaymentsReport({ tenantId, callerUser, callerRole, membership, query }) {
  const match = await buildScopeMatch({ tenantId, callerUser, callerRole, membership, query });
  addDateRangeFilter(match, 'createdAt', query.fromDate, query.toDate);

  const [byMethod, byStatus] = await Promise.all([
    Payment.aggregate([
      { $match: match },
      { $group: { _id: '$method', count: { $sum: 1 }, totalAmount: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 }, totalAmount: { $sum: '$amount' } } },
    ]),
  ]);

  return { byMethod, byStatus };
}

export async function getGstReport({ tenantId, callerUser, callerRole, membership, query }) {
  const match = await buildScopeMatch({ tenantId, callerUser, callerRole, membership, query });
  addDateRangeFilter(match, 'issueDate', query.fromDate, query.toDate);

  const gstSummary = await Invoice.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$propertyId',
        invoiceCount: { $sum: 1 },
        taxableSubtotal: { $sum: { $subtract: ['$subtotal', '$discountAmount'] } },
        totalTaxAmount: { $sum: '$taxAmount' },
        grandTotal: { $sum: '$grandTotal' },
      },
    },
  ]);

  return { gstByBranch: gstSummary };
}
