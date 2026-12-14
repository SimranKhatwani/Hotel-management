const nowLocal = new Date();
export const TODAY = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

export function addDays(dateStr, days) {
  const iso = String(dateStr || TODAY).slice(0, 10);
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function calculateNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(`${String(checkIn).slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${String(checkOut).slice(0, 10)}T00:00:00Z`);
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 1;
}

export function datesOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

export function formatINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateDisplay(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function isRoomAvailableForDates(
  room,
  bookings,
  blockedDates,
  checkIn,
  checkOut,
  excludeBookingId = null
) {
  if (!room || room.archived) return false;
  if (room.status === 'Out of Service' || room.status === 'Under Maintenance') {
    return false;
  }

  const hasOverlappingBooking = (bookings || []).some((b) => {
    if (b.id === excludeBookingId) return false;
    if (b.status === 'Cancelled' || b.status === 'Checked-out' || b.status === 'No-show') {
      return false;
    }
    const assignedIds = b.assignedRoomIds || (b.roomId ? [b.roomId] : []);
    if (!assignedIds.includes(room.id)) return false;
    return datesOverlap(checkIn, checkOut, b.checkIn, b.checkOut);
  });

  if (hasOverlappingBooking) return false;

  const hasBlock = (blockedDates || []).some((blk) => {
    if (blk.roomId !== room.id) return false;
    return datesOverlap(checkIn, checkOut, blk.startDate, blk.endDate);
  });

  return !hasBlock;
}

export function getAvailableRoomsForCategory(
  rooms,
  bookings,
  blockedDates,
  tenantId,
  categoryId,
  checkIn,
  checkOut,
  excludeBookingId = null
) {
  return (rooms || [])
    .filter(
      (r) =>
        r.tenantId === tenantId &&
        r.categoryId === categoryId &&
        isRoomAvailableForDates(r, bookings, blockedDates, checkIn, checkOut, excludeBookingId)
    )
    .sort((a, b) =>
      String(a.roomNumber || '').localeCompare(String(b.roomNumber || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );
}

export function getEffectiveNightlyRate({
  basePrice,
  rateRules = [],
  tenantId,
  categoryId,
  checkIn,
}) {
  let price = Number(basePrice || 0);
  const matchingRules = rateRules.filter(
    (rule) =>
      rule.tenantId === tenantId &&
      rule.active &&
      (!rule.categoryId || rule.categoryId === 'ALL' || rule.categoryId === categoryId)
  );

  const dayOfWeek = checkIn ? new Date(`${checkIn}T00:00:00`).getDay() : 3;
  const isWeekend = dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0;

  matchingRules.forEach((rule) => {
    if (rule.type === 'Seasonal' || rule.type === 'Holiday' || rule.type === 'Date-wise') {
      if (rule.startDate && rule.endDate && checkIn >= rule.startDate && checkIn <= rule.endDate) {
        if (rule.adjustmentType === 'Percentage') {
          price = Math.round(price * (1 + rule.adjustmentValue / 100));
        } else {
          price += Number(rule.adjustmentValue || 0);
        }
      }
    } else if (rule.type === 'Weekend' && isWeekend) {
      if (rule.adjustmentType === 'Percentage') {
        price = Math.round(price * (1 + rule.adjustmentValue / 100));
      } else {
        price += Number(rule.adjustmentValue || 0);
      }
    }
  });

  return Math.max(price, 1000);
}

export function validateCoupon({ couponCode, tenantId, categoryId, subtotal, coupons }) {
  if (!couponCode || !couponCode.trim()) {
    return { valid: false, error: 'Please enter a coupon code.' };
  }
  const normalized = couponCode.trim().toUpperCase();
  const coupon = (coupons || []).find(
    (c) => c.code.toUpperCase() === normalized && (!c.tenantId || c.tenantId === 'ALL' || c.tenantId === tenantId)
  );
  if (!coupon) {
    return { valid: false, error: 'Invalid coupon code for this property.' };
  }
  if (!coupon.active) {
    return { valid: false, error: 'This promotional code is currently inactive.' };
  }
  if (coupon.startDate && TODAY < coupon.startDate) {
    return { valid: false, error: `Offer starts on ${formatDateDisplay(coupon.startDate)}.` };
  }
  if (coupon.expiryDate && TODAY > coupon.expiryDate) {
    return { valid: false, error: 'This coupon has expired.' };
  }
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, error: 'Coupon redemption limit reached.' };
  }
  if (coupon.minBookingAmount && subtotal < coupon.minBookingAmount) {
    return {
      valid: false,
      error: `Minimum booking value of ${formatINR(coupon.minBookingAmount)} required.`,
    };
  }
  if (
    coupon.applicableCategoryIds &&
    coupon.applicableCategoryIds.length > 0 &&
    !coupon.applicableCategoryIds.includes('ALL') &&
    categoryId &&
    !coupon.applicableCategoryIds.includes(categoryId)
  ) {
    return { valid: false, error: 'Coupon does not apply to the selected room category.' };
  }

  let discount = 0;
  if (coupon.discountType === 'Percentage') {
    discount = Math.round((subtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  } else {
    discount = Math.min(coupon.discountValue, subtotal);
  }

  return { valid: true, coupon, discount };
}

export function calculatePricingBreakdown({
  nightlyRate,
  nights,
  roomCount = 1,
  extraServicesTotal = 0,
  mealPlanExtraPerNight = 0,
  discount = 0,
  gstRateOverride = null,
}) {
  const safeNights = Math.max(1, Number(nights || 1));
  const safeRooms = Math.max(1, Number(roomCount || 1));
  const roomSubtotal = Math.round(Number(nightlyRate || 0) * safeNights * safeRooms);
  const mealPlanTotal = Math.round(Number(mealPlanExtraPerNight || 0) * safeNights * safeRooms);
  const extrasTotal = Math.round(Number(extraServicesTotal || 0));
  const grossSubtotal = roomSubtotal + mealPlanTotal + extrasTotal;
  const appliedDiscount = Math.min(Math.round(Number(discount || 0)), grossSubtotal);
  const taxableAmount = Math.max(0, grossSubtotal - appliedDiscount);
  const gstRate = gstRateOverride !== null ? Number(gstRateOverride) : nightlyRate > 7500 ? 18 : 12;
  const gstAmount = Math.round((taxableAmount * gstRate) / 100);
  const totalAmount = taxableAmount + gstAmount;

  return {
    nightlyRate,
    nights: safeNights,
    roomCount: safeRooms,
    roomSubtotal,
    mealPlanTotal,
    extrasTotal,
    grossSubtotal,
    discount: appliedDiscount,
    taxableAmount,
    gstRate,
    gstAmount,
    totalAmount,
  };
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function exportToCSV(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] === null || row[h] === undefined ? '' : String(row[h]);
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
