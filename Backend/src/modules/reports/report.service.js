import {
  Booking,
  Folio,
  Guest,
  HousekeepingTask,
  Invoice,
  Payment,
  Property,
  Room,
} from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BOOKING_STATUS,
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  ROOM_STATUS,
} from '../../utils/constants.js';
import { getAccessibleBranchFilter } from '../../utils/rbacHelpers.js';
import { round2 } from '../folios/folio.service.js';
import { assertFeatureEnabled } from '../subscriptions/subscriptionQuota.service.js';

const SUCCESSFUL_COLLECTION_MATCH = {
  paymentType: { $ne: PAYMENT_TYPES.REFUND },
  status: {
    $in: [
      PAYMENT_STATUS.SUCCESS,
      PAYMENT_STATUS.PARTIALLY_REFUNDED,
      PAYMENT_STATUS.REFUNDED,
    ],
  },
};

async function buildScopeMatch({ tenantId, callerUser, callerRole, membership, query }) {
  if (!tenantId) {
    if (callerUser?.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
      return {};
    }
    throw new ApiError(403, 'Tenant context is required.');
  }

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
  if (!fromDate && !toDate) return;

  const range = {};
  if (fromDate) {
    const start = new Date(fromDate);
    if (Number.isNaN(start.getTime())) {
      throw new ApiError(400, 'Invalid fromDate filter.');
    }
    range.$gte = start;
  }
  if (toDate) {
    const end = new Date(toDate);
    if (Number.isNaN(end.getTime())) {
      throw new ApiError(400, 'Invalid toDate filter.');
    }
    // Include full end day when a date-only string (YYYY-MM-DD) is passed
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(toDate).trim())) {
      end.setUTCHours(23, 59, 59, 999);
    }
    range.$lte = end;
  }
  if (range.$gte && range.$lte && range.$gte > range.$lte) {
    throw new ApiError(400, 'fromDate cannot be after toDate.');
  }

  match[field] = range;
}

async function countScopedGuests({ scope }) {
  if (!scope.tenantId) {
    return Guest.countDocuments({});
  }
  if (!scope.propertyId) {
    return Guest.countDocuments({ tenantId: scope.tenantId });
  }

  const [directGuestIds, bookingGuestIds] = await Promise.all([
    Guest.distinct('_id', { tenantId: scope.tenantId, propertyId: scope.propertyId }),
    Booking.distinct('guestId', { tenantId: scope.tenantId, propertyId: scope.propertyId }),
  ]);

  const uniqueIds = new Set([
    ...directGuestIds.map((id) => id.toString()),
    ...bookingGuestIds.map((id) => id.toString()),
  ]);
  return uniqueIds.size;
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
          ...SUCCESSFUL_COLLECTION_MATCH,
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
    countScopedGuests({ scope }),
  ]);

  const paidRow = paymentStats[0] || { grossCollected: 0, totalRefunded: 0, count: 0 };
  const duesRow = outstandingFolioStats[0] || { totalOutstanding: 0, openFolios: 0 };

  return {
    bookingsByStatus: bookingStats,
    revenue: {
      grossCollected: round2(paidRow.grossCollected),
      totalRefunded: round2(paidRow.totalRefunded),
      netRevenue: round2(paidRow.grossCollected - paidRow.totalRefunded),
      paymentCount: paidRow.count,
    },
    roomsByStatus: roomStatusStats,
    outstandingDues: {
      totalOutstanding: round2(duesRow.totalOutstanding),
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
    ...SUCCESSFUL_COLLECTION_MATCH,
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
          grossAmount: { $round: ['$grossAmount', 2] },
          refundedAmount: { $round: ['$refundedAmount', 2] },
          netRevenue: { $round: [{ $subtract: ['$grossAmount', '$refundedAmount'] }, 2] },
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
          grossAmount: { $sum: '$amount' },
          refundedAmount: { $sum: '$refundedAmount' },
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

  const [byMethod, byStatus, summaryAgg] = await Promise.all([
    // Count only successful collections (excluding FAILED and REFUND ledger rows)
    Payment.aggregate([
      { $match: { ...match, ...SUCCESSFUL_COLLECTION_MATCH } },
      {
        $group: {
          _id: '$method',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
          refundedAmount: { $sum: '$refundedAmount' },
          netAmount: { $sum: { $subtract: ['$amount', '$refundedAmount'] } },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { ...match, paymentType: { $ne: PAYMENT_TYPES.REFUND } } },
      { $group: { _id: '$status', count: { $sum: 1 }, totalAmount: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          successfulGross: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$paymentType', PAYMENT_TYPES.REFUND] },
                    {
                      $in: [
                        '$status',
                        [
                          PAYMENT_STATUS.SUCCESS,
                          PAYMENT_STATUS.PARTIALLY_REFUNDED,
                          PAYMENT_STATUS.REFUNDED,
                        ],
                      ],
                    },
                  ],
                },
                '$amount',
                0,
              ],
            },
          },
          totalRefunds: {
            $sum: {
              $cond: [
                { $ne: ['$paymentType', PAYMENT_TYPES.REFUND] },
                '$refundedAmount',
                0,
              ],
            },
          },
          failedAmount: {
            $sum: { $cond: [{ $eq: ['$status', PAYMENT_STATUS.FAILED] }, '$amount', 0] },
          },
          failedCount: {
            $sum: { $cond: [{ $eq: ['$status', PAYMENT_STATUS.FAILED] }, 1, 0] },
          },
          refundCount: {
            $sum: { $cond: [{ $eq: ['$paymentType', PAYMENT_TYPES.REFUND] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const s = summaryAgg[0] || {
    successfulGross: 0,
    totalRefunds: 0,
    failedAmount: 0,
    failedCount: 0,
    refundCount: 0,
  };

  return {
    byMethod,
    byStatus,
    summary: {
      successfulGross: round2(s.successfulGross),
      totalRefunds: round2(s.totalRefunds),
      netCollected: round2(s.successfulGross - s.totalRefunds),
      failedAmount: round2(s.failedAmount),
      failedCount: s.failedCount,
      refundCount: s.refundCount,
    },
  };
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

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }

  let str = value instanceof Date ? value.toISOString() : String(value);

  // Guard against spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatCsvRow(values) {
  return `${values.map((v) => escapeCsvCell(v)).join(',')}\n`;
}

/**
 * Streams requested report type to HTTP response in CSV format using scoped queries and cursors.
 */
export async function streamReportCsv({
  res,
  tenantId,
  callerUser,
  callerRole,
  membership,
  query,
}) {
  const reportType = String(query.type || '').trim().toLowerCase();
  const format = String(query.format || 'csv').trim().toLowerCase();
  if (format !== 'csv') {
    throw new ApiError(400, "Only 'csv' export format is currently supported.");
  }

  if (!['revenue', 'payments', 'bookings', 'guests', 'occupancy'].includes(reportType)) {
    throw new ApiError(
      400,
      'type must be one of: revenue, payments, bookings, guests, occupancy.'
    );
  }

  if (['revenue', 'occupancy'].includes(reportType) && tenantId) {
    await assertFeatureEnabled(tenantId, 'advancedReports');
  }

  const scope = await buildScopeMatch({ tenantId, callerUser, callerRole, membership, query });

  const setCsvHeaders = () => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${reportType}-report.csv"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
  };

  if (reportType === 'revenue') {
    const { byBranch } = await getRevenueReport({
      tenantId,
      callerUser,
      callerRole,
      membership,
      query,
    });
    const branches = await Property.find({
      _id: { $in: byBranch.map((b) => b.propertyId) },
    })
      .select('name code')
      .lean();
    const branchMap = new Map(branches.map((b) => [b._id.toString(), b]));

    setCsvHeaders();
    res.write(
      formatCsvRow([
        'Property ID',
        'Property Name',
        'Property Code',
        'Gross Amount',
        'Refunded Amount',
        'Net Revenue',
        'Transactions',
      ])
    );
    for (const row of byBranch) {
      const prop = branchMap.get(String(row.propertyId));
      res.write(
        formatCsvRow([
          row.propertyId?.toString(),
          prop?.name || '',
          prop?.code || '',
          round2(row.grossAmount || 0),
          round2(row.refundedAmount || 0),
          round2(row.netRevenue || 0),
          row.transactions || 0,
        ])
      );
    }
    res.end();
    return;
  }

  if (reportType === 'occupancy') {
    const { occupancyByBranch } = await getOccupancyReport({
      tenantId,
      callerUser,
      callerRole,
      membership,
      query,
    });
    const branches = await Property.find({
      _id: { $in: occupancyByBranch.map((b) => b.propertyId) },
    })
      .select('name code')
      .lean();
    const branchMap = new Map(branches.map((b) => [b._id.toString(), b]));

    setCsvHeaders();
    res.write(
      formatCsvRow([
        'Property ID',
        'Property Name',
        'Total Rooms',
        'Occupied Rooms',
        'Reserved Rooms',
        'Available Rooms',
        'Maintenance Rooms',
        'Occupancy Rate (%)',
      ])
    );
    for (const row of occupancyByBranch) {
      const prop = branchMap.get(String(row.propertyId));
      res.write(
        formatCsvRow([
          row.propertyId?.toString(),
          prop?.name || '',
          row.totalRooms || 0,
          row.occupiedRooms || 0,
          row.reservedRooms || 0,
          row.availableRooms || 0,
          row.maintenanceRooms || 0,
          row.occupancyRatePercent || 0,
        ])
      );
    }
    res.end();
    return;
  }

  if (reportType === 'bookings') {
    const match = { ...scope };
    addDateRangeFilter(match, 'checkIn', query.fromDate, query.toDate);

    setCsvHeaders();
    res.write(
      formatCsvRow([
        'Booking Number',
        'Property ID',
        'Status',
        'Source',
        'Check In',
        'Check Out',
        'Rooms',
        'Subtotal',
        'Discount',
        'Tax',
        'Total Amount',
        'Payment Status',
      ])
    );

    const cursor = Booking.find(match).sort({ checkIn: -1 }).lean().cursor({ batchSize: 200 });
    for await (const b of cursor) {
      res.write(
        formatCsvRow([
          b.bookingNumber,
          b.propertyId?.toString(),
          b.bookingStatus,
          b.source,
          b.checkIn,
          b.checkOut,
          b.numberOfRooms,
          b.subtotal,
          b.discountAmount || 0,
          b.taxAmount || 0,
          b.totalAmount,
          b.paymentStatus,
        ])
      );
    }
    res.end();
    return;
  }

  if (reportType === 'payments') {
    const match = { ...scope };
    addDateRangeFilter(match, 'createdAt', query.fromDate, query.toDate);

    setCsvHeaders();
    res.write(
      formatCsvRow([
        'Transaction ID',
        'Property ID',
        'Booking ID',
        'Payment Type',
        'Method',
        'Status',
        'Currency',
        'Amount',
        'Refunded Amount',
        'Paid At',
        'Created At',
      ])
    );

    const cursor = Payment.find(match).sort({ createdAt: -1 }).lean().cursor({ batchSize: 200 });
    for await (const p of cursor) {
      res.write(
        formatCsvRow([
          p.transactionId,
          p.propertyId?.toString(),
          p.bookingId?.toString(),
          p.paymentType,
          p.method,
          p.status,
          p.currency || 'INR',
          p.amount,
          p.refundedAmount || 0,
          p.paidAt || '',
          p.createdAt,
        ])
      );
    }
    res.end();
    return;
  }

  // Guests export (preserves strict H5 branch scoping)
  const guestFilter = {};
  if (scope.tenantId) guestFilter.tenantId = scope.tenantId;
  if (scope.propertyId) {
    const [directGuestIds, bookingGuestIds] = await Promise.all([
      Guest.distinct('_id', { tenantId: scope.tenantId, propertyId: scope.propertyId }),
      Booking.distinct('guestId', { tenantId: scope.tenantId, propertyId: scope.propertyId }),
    ]);
    const uniqueGuestIds = [...new Set([...directGuestIds, ...bookingGuestIds].map(String))];
    guestFilter._id = { $in: uniqueGuestIds };
  }
  addDateRangeFilter(guestFilter, 'createdAt', query.fromDate, query.toDate);

  setCsvHeaders();
  res.write(
    formatCsvRow([
      'Guest ID',
      'Name',
      'Email',
      'Phone',
      'VIP',
      'Created At',
    ])
  );

  const cursor = Guest.find(guestFilter).sort({ createdAt: -1 }).lean().cursor({ batchSize: 200 });
  for await (const g of cursor) {
    res.write(
      formatCsvRow([
        g._id?.toString(),
        g.name,
        g.email || '',
        g.phone || '',
        g.isVIP ? 'YES' : 'NO',
        g.createdAt,
      ])
    );
  }
  res.end();
}
