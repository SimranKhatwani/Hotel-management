import { IMAGES } from '../data/assets';
import { websiteImageUrl } from './hotelBackendApi';

export function formatShortTicket(refCode, fallbackId) {
  const cleanedRef = String(refCode || '').trim();
  if (/^#?\d{3,4}$/.test(cleanedRef)) {
    return cleanedRef.startsWith('#') ? cleanedRef : `#${cleanedRef}`;
  }
  const source = String(fallbackId || cleanedRef || '0');
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) {
    hash = (hash * 31 + source.charCodeAt(i)) % 9000;
  }
  return `#${1000 + Math.abs(hash)}`;
}

export const ROOM_STATUS_FROM_API = {
  AVAILABLE: 'Available',
  OCCUPIED: 'Occupied',
  RESERVED: 'Reserved',
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Under Maintenance',
  BLOCKED: 'Out of Service',
};

export const ROOM_STATUS_TO_API = {
  Available: 'AVAILABLE',
  Occupied: 'OCCUPIED',
  Reserved: 'RESERVED',
  Cleaning: 'CLEANING',
  'Under Maintenance': 'MAINTENANCE',
  'Out of Service': 'BLOCKED',
  AVAILABLE: 'AVAILABLE',
  OCCUPIED: 'OCCUPIED',
  RESERVED: 'RESERVED',
  CLEANING: 'CLEANING',
  MAINTENANCE: 'MAINTENANCE',
  BLOCKED: 'BLOCKED',
};

export const BOOKING_STATUS_FROM_API = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked-in',
  CHECKED_OUT: 'Checked-out',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

export const BOOKING_STATUS_TO_API = {
  Pending: 'PENDING',
  Confirmed: 'CONFIRMED',
  'Checked-in': 'CHECKED_IN',
  'Checked-out': 'CHECKED_OUT',
  Cancelled: 'CANCELLED',
  'No-show': 'NO_SHOW',
};

export const BOOKING_PAYMENT_FROM_API = {
  UNPAID: 'Pending',
  PARTIALLY_PAID: 'Partially Paid',
  PAID: 'Paid',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Refunded',
};

export const PAYMENT_STATUS_FROM_API = {
  PENDING: 'Pending',
  SUCCESS: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Refunded',
  CANCELLED: 'Cancelled',
};

export const PAYMENT_METHOD_FROM_API = {
  CREDIT_CARD: 'Credit Card',
  DEBIT_CARD: 'Debit Card',
  UPI: 'UPI',
  NET_BANKING: 'Net Banking',
  PAY_AT_HOTEL: 'Pay at Hotel',
  CASH: 'Cash',
};

export const PAYMENT_METHOD_TO_API = {
  'Credit Card': 'CREDIT_CARD',
  'Debit Card': 'DEBIT_CARD',
  UPI: 'UPI',
  'Net Banking': 'NET_BANKING',
  'Pay at Hotel': 'PAY_AT_HOTEL',
  Cash: 'CASH',
  CREDIT_CARD: 'CREDIT_CARD',
  DEBIT_CARD: 'DEBIT_CARD',
  UPI: 'UPI',
  NET_BANKING: 'NET_BANKING',
  PAY_AT_HOTEL: 'PAY_AT_HOTEL',
  CASH: 'CASH',
};

export const SOURCE_FROM_API = {
  WEBSITE: 'Website',
  MOBILE_APP: 'Mobile App',
  WALK_IN: 'Walk-in',
  PHONE: 'Phone',
  ADMIN: 'Admin',
};

export const SOURCE_TO_API = {
  Website: 'WEBSITE',
  'Mobile App': 'MOBILE_APP',
  'Walk-in': 'WALK_IN',
  Phone: 'PHONE',
  Admin: 'ADMIN',
  WEBSITE: 'WEBSITE',
  MOBILE_APP: 'MOBILE_APP',
  WALK_IN: 'WALK_IN',
  PHONE: 'PHONE',
  ADMIN: 'ADMIN',
};

export const HOUSEKEEPING_FROM_API = {
  PENDING: 'Pending',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  INSPECTION_REQUIRED: 'Inspection',
  COMPLETED: 'Completed',
};

export const HOUSEKEEPING_TO_API = {
  Pending: 'PENDING',
  Assigned: 'ASSIGNED',
  'In Progress': 'IN_PROGRESS',
  Inspection: 'INSPECTION_REQUIRED',
  Completed: 'COMPLETED',
};

export const MAINTENANCE_STATUS_FROM_API = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Resolved',
  CANCELLED: 'Cancelled',
};

export const MAINTENANCE_STATUS_TO_API = {
  Open: 'OPEN',
  Assigned: 'ASSIGNED',
  'In Progress': 'IN_PROGRESS',
  Resolved: 'COMPLETED',
  Cancelled: 'CANCELLED',
};

export const SERVICE_ORDER_STATUS_FROM_API = {
  PENDING: 'Pending',
  IN_PROGRESS: 'Preparing',
  COMPLETED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const SERVICE_ORDER_STATUS_TO_API = {
  Pending: 'PENDING',
  Preparing: 'IN_PROGRESS',
  Ready: 'IN_PROGRESS',
  Delivered: 'COMPLETED',
  Cancelled: 'CANCELLED',
};

export const ID_TYPE_FROM_API = {
  PASSPORT: 'Passport',
  AADHAAR: 'Aadhaar',
  DRIVING_LICENSE: 'Driving License',
  OTHER: 'Other',
};

export const ID_TYPE_TO_API = {
  Passport: 'PASSPORT',
  Aadhaar: 'AADHAAR',
  'Driving License': 'DRIVING_LICENSE',
  Other: 'OTHER',
};

function toDateStr(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

export function mapPlan(plan) {
  if (!plan) return null;
  return {
    id: plan._id,
    name: plan.planName,
    tagline: plan.description || `${plan.billingCycle} Hospitality Tier`,
    monthlyPrice: plan.billingCycle === 'YEARLY' ? Math.round(plan.price / 12) : plan.price,
    yearlyPrice: plan.billingCycle === 'YEARLY' ? plan.price : plan.price * 10,
    price: plan.price,
    billingCycle: plan.billingCycle,
    branchLimit: plan.branchLimit,
    roomLimit: plan.roomLimit,
    staffLimit: plan.staffLimit,
    features: {
      websiteCms: Boolean(plan.features?.websiteCms),
      restaurantPos: Boolean(plan.features?.restaurantPos),
      advancedReports: Boolean(plan.features?.advancedReports),
      coupons: Boolean(plan.features?.coupons),
      housekeeping: Boolean(plan.features?.housekeeping),
      multiRoleStaff: Boolean(plan.features?.multiRoleStaff),
      apiAccess: Boolean(plan.features?.apiAccess),
    },
    active: plan.status === 'ACTIVE',
  };
}

export function mapPropertyToHotel(prop, subscription = null, tenantObj = null) {
  if (!prop) return null;
  const heroFallback = prop.images?.[0] || IMAGES.jaipurHero;
  const policiesArr = Array.isArray(prop.policies) ? prop.policies : [];
  const planId = subscription?.planId?._id || subscription?.planId || null;

  return {
    id: prop._id,
    propertyId: prop._id,
    realTenantId: prop.tenantId?._id || prop.tenantId || tenantObj?._id || null,
    name: prop.hotelName || prop.name,
    branchName: prop.name,
    code: prop.code,
    slug: prop.slug || prop._id,
    category: 'Heritage Palace',
    city: prop.city || '',
    state: prop.state || '',
    country: prop.country || 'India',
    pincode: prop.pincode || '',
    address: prop.address || '',
    phone: prop.phone || '',
    email: prop.email || '',
    gstin: prop.GSTIN || '',
    checkInTime: prop.checkInTime || '14:00',
    checkOutTime: prop.checkOutTime || '11:00',
    description: prop.description || '',
    amenities: Array.isArray(prop.amenities) ? prop.amenities : [],
    policiesArray: policiesArr,
    policies: {
      cancellation: policiesArr[0] || 'Free cancellation up to 48 hours prior to arrival.',
      children: policiesArr[1] || 'Children under 12 stay complimentary with existing bedding.',
    },
    images: prop.images?.length ? prop.images : [IMAGES.jaipurHero, IMAGES.suiteInterior, IMAGES.fineDining],
    gallery: prop.images?.length ? prop.images : [IMAGES.jaipurHero, IMAGES.suiteInterior, IMAGES.fineDining, IMAGES.spaSanctuary],
    heroImage: heroFallback,
    isPublished: Boolean(prop.isPublished),
    status: prop.status === 'ACTIVE' ? 'Active' : 'Inactive',
    planId,
    subscriptionStatus: subscription?.status || 'ACTIVE',
    ownerName: tenantObj?.name || 'Property Administrator',
    ownerEmail: prop.email || '',
    startingPrice: 3000,
    rating: 4.9,
    reviewsCount: 0,
    cms: {
      primaryColor: '#542B32',
      accentColor: '#C4A46A',
      heroHeadline: prop.hotelName || prop.name,
      heroSubheadline: prop.description || '',
      aboutHeading: `About ${prop.hotelName || prop.name}`,
      aboutCopy: prop.description || '',
      featuredOfferBanner: '',
      footerNote: '',
      seoTitle: `${prop.hotelName || prop.name} | Luxury Hospitality`,
      seoDescription: prop.description || '',
    },
    settings: {
      currency: 'INR',
      gstRate: prop.gstRate !== undefined && prop.gstRate !== null ? Number(prop.gstRate) : 12,
      autoAssignRooms: true,
      requireAdvancePercent: 25,
      invoicePrefix: 'INV',
      roomServiceSettings: {
        enabled: prop.roomServiceSettings?.enabled !== false,
        startTime: prop.roomServiceSettings?.startTime || '00:00',
        endTime: prop.roomServiceSettings?.endTime || '23:59',
        minOrderAmount: Number(prop.roomServiceSettings?.minOrderAmount || 0),
        serviceChargeRate: Number(prop.roomServiceSettings?.serviceChargeRate || 0),
      },
    },
  };
}

export function mapRoomCategory(cat, fallbackPropertyId = null) {
  if (!cat) return null;
  return {
    id: cat._id,
    tenantId: cat.propertyId?._id || cat.propertyId || fallbackPropertyId,
    propertyId: cat.propertyId?._id || cat.propertyId || fallbackPropertyId,
    realTenantId: cat.tenantId,
    name: cat.name,
    description: cat.description || '',
    basePrice: Number(cat.basePrice || 0),
    breakfastPrice: Number(cat.breakfastPrice ?? 600),
    maxOccupancy: Number(cat.maxOccupancy || 2),
    maxAdults: Number(cat.maxOccupancy || 2),
    maxChildren: 1,
    sizeSqFt: 520,
    bedType: cat.bedConfiguration || 'King Bed',
    amenities: Array.isArray(cat.amenities) ? cat.amenities : [],
    images: cat.images?.length ? cat.images.map((u) => websiteImageUrl(u)) : [IMAGES.suiteInterior],
    image: cat.images?.[0] ? websiteImageUrl(cat.images[0]) : IMAGES.suiteInterior,
    totalRooms: cat.totalRooms ?? null,
    availableRooms: cat.availableRooms ?? null,
    status: cat.status,
    mealPlans: [
      { id: 'ep', code: 'ROOM_ONLY', name: 'Room Only', extraPerNight: 0 },
      { id: 'cp', code: 'BREAKFAST_INCLUDED', name: 'Breakfast Included', extraPerNight: Number(cat.breakfastPrice ?? 600) },
    ],
  };
}

export function mapRoom(room, fallbackPropertyId = null) {
  if (!room) return null;
  const propertyId = room.propertyId?._id || room.propertyId || fallbackPropertyId;
  const categoryId = room.categoryId?._id || room.categoryId;
  return {
    id: room._id,
    tenantId: propertyId,
    propertyId,
    realTenantId: room.tenantId,
    categoryId,
    roomNumber: room.roomNumber,
    floor: room.floor || '1',
    status: ROOM_STATUS_FROM_API[room.status] || room.status || 'Available',
    rawStatus: room.status,
    priceOverride: room.priceOverride ?? null,
    notes: room.description || '',
    description: room.description || '',
    activeBookings: room.activeBookings || [],
    isBookedToday: Boolean(room.isBookedToday),
    isAvailableToday: room.isAvailableToday ?? (room.status === 'AVAILABLE'),
    archived: Boolean(room.isDeleted),
  };
}

export function mapGuest(guest, fallbackPropertyId = null) {
  if (!guest) return null;
  return {
    id: guest._id,
    tenantId: guest.propertyId?._id || guest.propertyId || fallbackPropertyId,
    propertyId: guest.propertyId?._id || guest.propertyId || fallbackPropertyId,
    realTenantId: guest.tenantId,
    name: guest.name,
    email: guest.email || '',
    phone: guest.phone || '',
    city: '',
    idType: ID_TYPE_FROM_API[guest.idType] || 'Passport',
    idNumber: guest.idNumber || '',
    vip: Boolean(guest.isVIP),
    preferences: guest.preferences || '',
    specialRequests: guest.preferences || '',
    archived: guest.status === 'INACTIVE',
  };
}

export function mapBooking(
  booking,
  { rooms = [], payments = [], folios = [], categoriesById = {}, fallbackPropertyId = null } = {}
) {
  if (!booking) return null;
  const propertyId = booking.propertyId?._id || booking.propertyId || fallbackPropertyId;
  const checkIn = toDateStr(booking.checkIn);
  const checkOut = toDateStr(booking.checkOut);
  const d1 = new Date(`${checkIn}T00:00:00`);
  const d2 = new Date(`${checkOut}T00:00:00`);
  const nights = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) || 1);

  const assignedRoomIds = rooms.map((br) => br.roomId?._id || br.roomId).filter(Boolean);
  const roomNumbers = rooms.map((br) => br.roomId?.roomNumber).filter(Boolean);
  const firstCatId =
    rooms[0]?.categoryId?._id ||
    rooms[0]?.categoryId ||
    booking.categoryId?._id ||
    booking.categoryId ||
    null;
  const catName =
    rooms[0]?.categoryId?.name ||
    (firstCatId && categoriesById[firstCatId]?.name) ||
    'Suite';

  const bookingPayments = payments.filter(
    (p) => String(p.bookingId?._id || p.bookingId) === String(booking._id)
  );
  const successfulPaid = bookingPayments
    .filter((p) => p.paymentType !== 'REFUND' && ['SUCCESS', 'PARTIALLY_REFUNDED'].includes(p.status))
    .reduce((sum, p) => sum + Number(p.amount || 0) - Number(p.refundedAmount || 0), 0);
  const latestPayment =
    bookingPayments.find((p) => p.status !== 'CANCELLED' && p.paymentType !== 'REFUND') ||
    bookingPayments[0] ||
    null;
  const paymentMethod = latestPayment
    ? PAYMENT_METHOD_FROM_API[latestPayment.method] || latestPayment.method
    : 'Pending';

  const folioSummary = booking.folioSummary || null;
  const folioFromList =
    folios.find((f) => String(f.bookingId?._id || f.bookingId) === String(booking._id)) || null;
  const extraCharges = Array.isArray(booking.extraCharges) ? booking.extraCharges : [];

  const roomSubtotal = Number(booking.subtotal || 0);
  const discount = Number(booking.discountAmount || 0);
  const roomTaxAmount = Number(booking.taxAmount || 0);
  const roomTotalAmount = Number(booking.totalAmount || 0);

  const extrasBaseTotal = Number(
    (
      folioSummary?.extrasBaseTotal ??
      extraCharges.reduce((s, c) => s + Number(c.baseAmount || 0), 0)
    ).toFixed(2)
  );
  const extrasTaxTotal = Number(
    (
      folioSummary?.extrasTaxTotal ??
      extraCharges.reduce((s, c) => s + Number(c.taxAmount || 0), 0)
    ).toFixed(2)
  );
  const extrasTotal = Number(
    (
      folioSummary?.extrasTotal ??
      extraCharges.reduce((s, c) => s + Number(c.amount || 0), 0)
    ).toFixed(2)
  );

  const folioTotalCharges = Number(
    folioSummary?.totalCharges ?? folioFromList?.totalCharges ?? roomTotalAmount + extrasTotal
  );
  const totalAmount = folioTotalCharges > 0 ? folioTotalCharges : roomTotalAmount;
  const subtotal = Number((roomSubtotal + extrasBaseTotal).toFixed(2));
  const gstAmount = Number((roomTaxAmount + extrasTaxTotal).toFixed(2));
  const taxable = Math.max(0, subtotal - discount);
  const roomTaxable = Math.max(0, roomSubtotal - discount);
  const gstRate = roomTaxable > 0 ? Math.round((roomTaxAmount / roomTaxable) * 100) : 12;

  const folioPaidRaw =
    folioSummary?.totalPaid !== undefined && folioSummary?.totalPaid !== null
      ? Number(folioSummary.totalPaid)
      : folioFromList?.totalPaid !== undefined && folioFromList?.totalPaid !== null
      ? Number(folioFromList.totalPaid)
      : null;

  const paidAmount =
    folioPaidRaw !== null
      ? folioPaidRaw
      : successfulPaid > 0
      ? successfulPaid
      : booking.paymentStatus === 'PAID'
      ? totalAmount
      : 0;

  const balanceDue =
    folioSummary?.balanceDue !== undefined && folioSummary?.balanceDue !== null
      ? Number(folioSummary.balanceDue)
      : folioFromList?.balanceDue !== undefined && folioFromList?.balanceDue !== null
      ? Number(folioFromList.balanceDue)
      : Math.max(0, Number((totalAmount - paidAmount).toFixed(2)));

  let resolvedPaymentStatus = BOOKING_PAYMENT_FROM_API[booking.paymentStatus] || 'Pending';
  if (booking.paymentStatus !== 'REFUNDED') {
    if (balanceDue <= 0.01 && paidAmount > 0) resolvedPaymentStatus = 'Paid';
    else if (paidAmount > 0 && balanceDue > 0.01) resolvedPaymentStatus = 'Partially Paid';
  }

  return {
    id: booking._id,
    bookingNumber: booking.bookingNumber,
    ticketNumber: formatShortTicket(booking.bookingNumber, booking._id),
    tenantId: propertyId,
    propertyId,
    realTenantId: booking.tenantId,
    guestId: booking.guestId?._id || booking.guestId,
    guestName: booking.guestId?.name || 'Guest',
    guestEmail: booking.guestId?.email || '',
    guestPhone: booking.guestId?.phone || '',
    categoryId: firstCatId,
    categoryName: catName,
    roomCount: Number(booking.numberOfRooms || assignedRoomIds.length || 1),
    assignedRoomIds,
    roomNumbers: roomNumbers.length ? roomNumbers : ['Pending'],
    checkIn,
    checkOut,
    nights,
    adults: Number(booking.adults || 1),
    children: Number(booking.children || 0),
    source: SOURCE_FROM_API[booking.source] || booking.source || 'Website',
    status: BOOKING_STATUS_FROM_API[booking.bookingStatus] || booking.bookingStatus || 'Confirmed',
    rawStatus: booking.bookingStatus,
    paymentStatus: resolvedPaymentStatus,
    paymentMethod,
    paidAmount,
    balanceDue,
    couponCode: booking.couponCode || '',
    notes: booking.specialRequests || '',
    specialRequests: booking.specialRequests || '',
    createdAt: toDateStr(booking.createdAt),
    pricing: {
      nights,
      nightlyRate: nights > 0 ? Math.round(roomSubtotal / nights) : roomSubtotal,
      roomSubtotal,
      roomTaxAmount,
      roomTotalAmount,
      mealPlanTotal: 0,
      extrasBaseTotal,
      extrasTaxTotal,
      extrasTotal,
      subtotal,
      discount,
      taxableAmount: taxable,
      gstRate,
      gstAmount,
      totalAmount,
    },
    extraCharges,
  };
}

export function mapPayment(payment, fallbackPropertyId = null, bookingsById = {}) {
  if (!payment) return null;
  const bookingObj = typeof payment.bookingId === 'object' ? payment.bookingId : null;
  const bookingId = bookingObj?._id || payment.bookingId;
  const matchedBooking = bookingId ? bookingsById[String(bookingId)] : null;
  const amount = Number(payment.amount || 0);
  const bookingTotal = Number(bookingObj?.totalAmount ?? matchedBooking?.pricing?.totalAmount ?? 0);
  const bookingTax = Number(bookingObj?.taxAmount ?? matchedBooking?.pricing?.gstAmount ?? 0);
  const isRefundEntry = String(payment.paymentType || '').toUpperCase() === 'REFUND';
  const gstAmount =
    !isRefundEntry && bookingTotal > 0 && bookingTax > 0
      ? Number(((Math.min(amount, bookingTotal) / bookingTotal) * bookingTax).toFixed(2))
      : 0;

  return {
    id: payment._id,
    ticketNumber: formatShortTicket(null, payment._id),
    tenantId: payment.propertyId?._id || payment.propertyId || fallbackPropertyId,
    propertyId: payment.propertyId?._id || payment.propertyId || fallbackPropertyId,
    realTenantId: payment.tenantId,
    bookingId,
    bookingNumber: bookingObj?.bookingNumber || matchedBooking?.bookingNumber || '',
    bookingTicketNumber: formatShortTicket(
      bookingObj?.bookingNumber || matchedBooking?.bookingNumber,
      bookingId
    ),
    guestName: bookingObj?.guestId?.name || matchedBooking?.guestName || '',
    amount,
    refundedAmount: Number(payment.refundedAmount || 0),
    gstAmount,
    method: PAYMENT_METHOD_FROM_API[payment.method] || payment.method || 'UPI',
    status: PAYMENT_STATUS_FROM_API[payment.status] || payment.status || 'Paid',
    rawStatus: payment.status,
    paymentType: payment.paymentType,
    parentPaymentId: payment.parentPaymentId?._id || payment.parentPaymentId || null,
    transactionId: payment.transactionId || '',
    date: toDateStr(payment.paidAt || payment.createdAt),
    notes: payment.notes || '',
  };
}

export function mapRateRule(rule, fallbackPropertyId = null) {
  if (!rule) return null;
  const days = Array.isArray(rule.daysOfWeek) ? rule.daysOfWeek : [];
  return {
    id: rule._id,
    tenantId: rule.propertyId?._id || rule.propertyId || fallbackPropertyId,
    propertyId: rule.propertyId?._id || rule.propertyId || fallbackPropertyId,
    categoryId: rule.categoryId?._id || rule.categoryId || 'ALL',
    name: rule.name || 'Dynamic Rate Rule',
    type: days.length > 0 ? 'Weekend' : 'Seasonal',
    startDate: toDateStr(rule.startDate),
    endDate: toDateStr(rule.endDate),
    adjustmentType: rule.rateType === 'FIXED' ? 'Fixed' : 'Percentage',
    adjustmentValue: Number(rule.price || 0),
    daysOfWeek: days,
    priority: Number(rule.priority || 0),
    active: rule.status === 'ACTIVE',
  };
}

export function mapCoupon(coupon, fallbackPropertyId = null) {
  if (!coupon) return null;
  return {
    id: coupon._id,
    tenantId: fallbackPropertyId || coupon.tenantId,
    realTenantId: coupon.tenantId,
    code: coupon.code,
    title: coupon.title || `${coupon.code} Offer`,
    discountType: coupon.discountType === 'FIXED' ? 'Fixed' : 'Percentage',
    discountValue: Number(coupon.discountValue || 0),
    minBookingAmount: Number(coupon.minimumBookingAmount || 0),
    maxDiscount: coupon.maximumDiscount ?? '',
    startDate: toDateStr(coupon.validFrom),
    expiryDate: toDateStr(coupon.validUntil),
    usageLimit: coupon.usageLimit ?? '',
    conditionType: coupon.conditionType || 'NONE',
    perUserLimit: coupon.perUserLimit ?? '',
    usedCount: Number(coupon.usedCount || 0),
    applicableCategoryIds: coupon.applicableCategories?.length ? coupon.applicableCategories : ['ALL'],
    active: coupon.status === 'ACTIVE',
  };
}

export function mapHousekeepingTask(task, staffByMembershipId = {}, fallbackPropertyId = null) {
  if (!task) return null;
  const roomObj = typeof task.roomId === 'object' ? task.roomId : null;
  const staffId = task.staffId?._id || task.staffId || null;
  return {
    id: task._id,
    tenantId: task.propertyId?._id || task.propertyId || fallbackPropertyId,
    propertyId: task.propertyId?._id || task.propertyId || fallbackPropertyId,
    roomId: roomObj?._id || task.roomId,
    roomNumber: roomObj?.roomNumber || '',
    taskType: task.taskType || 'Cleaning',
    description: task.description || '',
    priority: 'Normal',
    staffId,
    assignedTo: (staffId && staffByMembershipId[staffId]?.name) || task.staffId?.userId?.name || 'Unassigned',
    status: HOUSEKEEPING_FROM_API[task.status] || task.status || 'Pending',
    rawStatus: task.status,
    checklist: [
      { label: 'Linen & Bedding Refresh', done: task.status === 'COMPLETED' },
      { label: 'Bathroom Sanitization', done: task.status === 'COMPLETED' },
      { label: 'Amenity Replenishment', done: Boolean(task.inspectionPassed) },
    ],
  };
}

export function mapMaintenanceRequest(req, fallbackPropertyId = null) {
  if (!req) return null;
  const roomObj = typeof req.roomId === 'object' ? req.roomId : null;
  return {
    id: req._id,
    tenantId: req.propertyId?._id || req.propertyId || fallbackPropertyId,
    propertyId: req.propertyId?._id || req.propertyId || fallbackPropertyId,
    roomId: roomObj?._id || req.roomId,
    roomNumber: roomObj?.roomNumber || '—',
    title: req.issue,
    description: req.description || '',
    priority: req.priority || 'MEDIUM',
    status: MAINTENANCE_STATUS_FROM_API[req.status] || req.status || 'Open',
    rawStatus: req.status,
    reportedBy: 'Property Staff',
  };
}

export function mapService(svc, fallbackPropertyId = null) {
  if (!svc) return null;
  return {
    id: svc._id,
    tenantId: svc.propertyId?._id || svc.propertyId || fallbackPropertyId,
    propertyId: svc.propertyId?._id || svc.propertyId || fallbackPropertyId,
    name: svc.name,
    description: svc.description || '',
    price: Number(svc.price || 0),
    category: svc.chargeType || 'SERVICE',
    chargeType: svc.chargeType || 'SERVICE',
    available: svc.status ? svc.status === 'ACTIVE' : true,
  };
}

export function mapServiceOrder(order, bookingsById = {}, fallbackPropertyId = null) {
  if (!order) return null;
  const svcObj = typeof order.serviceId === 'object' ? order.serviceId : null;
  const bookingId = order.bookingId?._id || order.bookingId;
  const booking = bookingsById[bookingId];
  return {
    id: order._id,
    tenantId: order.propertyId?._id || order.propertyId || fallbackPropertyId,
    propertyId: order.propertyId?._id || order.propertyId || fallbackPropertyId,
    bookingId,
    roomNumber: booking?.roomNumbers?.[0] || '—',
    guestName: booking?.guestName || 'In-house Guest',
    serviceId: svcObj?._id || order.serviceId,
    items: [
      {
        name: svcObj?.name || 'Service Item',
        qty: Number(order.quantity || 1),
        price: Number(order.unitPrice || 0),
      },
    ],
    total: Number(order.totalAmount || 0),
    status: SERVICE_ORDER_STATUS_FROM_API[order.status] || order.status || 'Pending',
    rawStatus: order.status,
    postedToFolio: Boolean(order.addedToFolio),
    notes: order.notes || '',
  };
}

export function mapStaffMember(member, fallbackPropertyId = null) {
  if (!member) return null;
  const userObj = typeof member.userId === 'object' ? member.userId : {};
  const roleObj = typeof member.roleId === 'object' ? member.roleId : {};
  return {
    id: member._id,
    membershipId: member._id,
    userId: userObj._id || member.userId,
    tenantId: fallbackPropertyId || member.tenantId,
    realTenantId: member.tenantId,
    name: userObj.name || 'Staff Member',
    email: userObj.email || '',
    phone: userObj.phone || '',
    roleId: roleObj._id || member.roleId,
    role: roleObj.name || roleObj.code || 'Staff',
    roleCode: roleObj.code || '',
    department:
      roleObj.code === 'HOUSEKEEPING'
        ? 'Housekeeping'
        : roleObj.code === 'MAINTENANCE'
        ? 'Maintenance'
        : roleObj.code === 'ACCOUNTS'
        ? 'Accounts'
        : roleObj.code === 'RECEPTIONIST'
        ? 'Reception'
        : 'Management',
    active: member.membershipStatus === 'ACTIVE',
    status: member.membershipStatus,
    allowedModules: Array.isArray(member.allowedModules) ? member.allowedModules : null,
    defaultModules: Array.isArray(member.defaultModules) ? member.defaultModules : [],
    permissions: Array.isArray(member.effectivePermissions) ? member.effectivePermissions : [],
    assignedBranches: member.assignedBranches || [],
  };
}

export function mapNotification(notif, fallbackPropertyId = null) {
  if (!notif) return null;
  return {
    id: notif._id,
    tenantId: notif.propertyId || fallbackPropertyId || 'ALL',
    category: notif.eventType || 'Notification',
    title: notif.title,
    message: notif.message,
    read: Boolean(notif.isRead),
    createdAt: toDateStr(notif.createdAt),
  };
}
