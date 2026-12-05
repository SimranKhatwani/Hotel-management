import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { buildSeedData } from '../data/seedData';
import { IMAGES } from '../data/assets';
import {
  TODAY,
  addDays,
  calculateNights,
  calculatePricingBreakdown,
  getAvailableRoomsForCategory,
  getEffectiveNightlyRate,
  isRoomAvailableForDates,
  slugify,
  validateCoupon,
} from '../utils/hotelLogic';

const STORAGE_KEY = 'aurelia_saas_state_v2';
const AUTH_KEY = 'aurelia_saas_auth_v2';

const HotelSaaSContext = createContext(null);

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.hotels && parsed.rooms && parsed.bookings) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read saved SaaS state, restoring seed data.', err);
  }
  return buildSeedData();
}

function loadInitialAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn('Could not read saved auth state.', err);
  }
  return {
    customerUser: {
      name: 'Aarav Sharma',
      email: 'guest@demo.com',
      phone: '+91 98201 45210',
      city: 'New Delhi',
      vip: true,
    },
    adminUser: null,
    superAdminUser: null,
  };
}

export function HotelSaaSProvider({ children }) {
  const [state, setState] = useState(loadInitialState);
  const [auth, setAuth] = useState(loadInitialAuth);
  const [toasts, setToasts] = useState([]);
  const [bookingDraft, setBookingDraft] = useState({
    hotelId: 'tenant-jaipur',
    categoryId: 'cat-jpr-deluxe',
    checkIn: addDays(TODAY, 1),
    checkOut: addDays(TODAY, 3),
    adults: 2,
    children: 0,
    roomCount: 1,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Failed to persist state to localStorage', err);
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    } catch (err) {
      console.warn('Failed to persist auth to localStorage', err);
    }
  }, [auth]);

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = buildSeedData();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('Demo dataset restored to its original state.', 'info');
  }, [showToast]);

  // Helper: get tenant subscription plan & check feature access / limits
  const getTenantPlan = useCallback(
    (tenantId) => {
      const hotel = state.hotels.find((h) => h.id === tenantId);
      if (!hotel) return null;
      return state.plans.find((p) => p.id === hotel.planId) || state.plans[0];
    },
    [state.hotels, state.plans]
  );

  const hasPlanFeature = useCallback(
    (tenantId, featureKey) => {
      const hotel = state.hotels.find((h) => h.id === tenantId);
      if (!hotel || hotel.subscriptionStatus !== 'Active') return false;
      const plan = state.plans.find((p) => p.id === hotel.planId);
      return Boolean(plan?.features?.[featureKey]);
    },
    [state.hotels, state.plans]
  );

  // ==================== AUTH ACTIONS ====================
  const loginCustomer = (email) => {
    const existingGuest = state.guests.find(
      (g) => g.email.toLowerCase() === email.toLowerCase()
    );
    const user = {
      name: existingGuest?.name || 'Guest Traveller',
      email: email.toLowerCase(),
      phone: existingGuest?.phone || '+91 98201 00000',
      city: existingGuest?.city || 'Mumbai',
      vip: Boolean(existingGuest?.vip),
    };
    setAuth((prev) => ({ ...prev, customerUser: user }));
    showToast(`Welcome back, ${user.name}`);
    return { ok: true, user };
  };

  const signupCustomer = ({ name, email, phone, city }) => {
    const user = { name, email: email.toLowerCase(), phone, city: city || 'Mumbai', vip: false };
    setAuth((prev) => ({ ...prev, customerUser: user }));
    setState((prev) => ({
      ...prev,
      platformUsers: [
        ...prev.platformUsers.filter((u) => u.email.toLowerCase() !== email.toLowerCase()),
        {
          id: `usr-${Date.now()}`,
          name,
          email: email.toLowerCase(),
          role: 'Customer',
          tenantId: 'ALL',
          active: true,
          lastLogin: TODAY,
        },
      ],
    }));
    showToast('Account created successfully.');
    return { ok: true, user };
  };

  const updateCustomerProfile = (updates) => {
    setAuth((prev) => ({
      ...prev,
      customerUser: prev.customerUser ? { ...prev.customerUser, ...updates } : null,
    }));
    showToast('Profile details saved.');
  };

  const logoutCustomer = () => {
    setAuth((prev) => ({ ...prev, customerUser: null }));
    showToast('Signed out of customer account.', 'info');
  };

  const loginHotelAdmin = ({ email, roleLabel }) => {
    const matchedHotel =
      state.hotels.find((h) => h.ownerEmail.toLowerCase() === email.toLowerCase()) ||
      state.hotels.find((h) => email.toLowerCase().includes(h.slug.split('-')[0])) ||
      state.hotels[0];

    const platformUser = state.platformUsers.find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (platformUser && !platformUser.active) {
      showToast('This account has been deactivated by Super Admin.', 'error');
      return { ok: false, error: 'Account deactivated.' };
    }

    const adminUser = {
      name: matchedHotel.ownerName,
      email: email.toLowerCase(),
      role: roleLabel || 'Hotel Owner',
      tenantId: matchedHotel.id,
      hotelName: matchedHotel.name,
    };
    setAuth((prev) => ({ ...prev, adminUser }));
    showToast(`Signed in to ${matchedHotel.name}`);
    return { ok: true, adminUser };
  };

  const switchAdminDemoRole = (roleLabel, tenantId) => {
    const hotel = state.hotels.find((h) => h.id === (tenantId || auth.adminUser?.tenantId)) || state.hotels[0];
    setAuth((prev) => ({
      ...prev,
      adminUser: {
        name:
          roleLabel === 'Receptionist'
            ? 'Sunita Shekhawat (Front Desk)'
            : roleLabel === 'Housekeeping'
            ? 'Kavita Solanki (Housekeeping)'
            : hotel.ownerName,
        email: hotel.ownerEmail,
        role: roleLabel,
        tenantId: hotel.id,
        hotelName: hotel.name,
      },
    }));
    showToast(`Switched active admin role to ${roleLabel}`, 'info');
  };

  const logoutHotelAdmin = () => {
    setAuth((prev) => ({ ...prev, adminUser: null }));
    showToast('Signed out of Hotel Admin.', 'info');
  };

  const loginSuperAdmin = (email) => {
    const saUser = {
      name: 'Vikramaditya Sen',
      email: email || 'superadmin@hotelpro.demo',
      role: 'Super Admin',
    };
    setAuth((prev) => ({ ...prev, superAdminUser: saUser }));
    showToast('Signed in to Super Admin Control Plane.');
    return { ok: true };
  };

  const logoutSuperAdmin = () => {
    setAuth((prev) => ({ ...prev, superAdminUser: null }));
    showToast('Signed out of Super Admin.', 'info');
  };

  // ==================== BOOKING & CHECKOUT WORKFLOW (WORKFLOW 3) ====================
  const createBooking = (payload) => {
    const {
      tenantId,
      categoryId,
      checkIn,
      checkOut,
      adults,
      children,
      roomCount = 1,
      guestDetails,
      mealPlanId = 'ep',
      selectedServiceIds = [],
      couponCode = '',
      paymentMethod = 'Credit Card',
      source = 'Website',
      statusOverride = null,
      paymentStatusOverride = null,
      assignedRoomIdsOverride = null,
      notes = '',
    } = payload;

    const hotel = state.hotels.find((h) => h.id === tenantId);
    const category = state.roomCategories.find((c) => c.id === categoryId && c.tenantId === tenantId);
    if (!hotel || !category) {
      return { ok: false, error: 'Selected property or room category not found.' };
    }
    if (hotel.status !== 'Active') {
      return { ok: false, error: 'This hotel is currently not accepting reservations.' };
    }

    const nights = calculateNights(checkIn, checkOut);
    const availableRooms = getAvailableRoomsForCategory(
      state.rooms,
      state.bookings,
      state.blockedDates,
      tenantId,
      categoryId,
      checkIn,
      checkOut
    );

    let chosenRooms = [];
    if (assignedRoomIdsOverride && assignedRoomIdsOverride.length > 0) {
      for (const rId of assignedRoomIdsOverride) {
        const rm = state.rooms.find((r) => r.id === rId && r.tenantId === tenantId);
        if (!rm || !isRoomAvailableForDates(rm, state.bookings, state.blockedDates, checkIn, checkOut)) {
          return { ok: false, error: `Room ${rm?.roomNumber || rId} is unavailable for the selected dates.` };
        }
        chosenRooms.push(rm);
      }
    } else {
      if (availableRooms.length < roomCount) {
        return {
          ok: false,
          error: `Only ${availableRooms.length} ${category.name}(s) available for these dates.`,
        };
      }
      chosenRooms = availableRooms.slice(0, roomCount);
    }

    const effectiveNightly = getEffectiveNightlyRate({
      basePrice: category.basePrice,
      rateRules: state.rateRules,
      tenantId,
      categoryId,
      checkIn,
    });

    const mealPlan = (category.mealPlans || []).find((m) => m.id === mealPlanId) || {
      id: 'ep',
      name: 'Room Only',
      extraPerNight: 0,
    };

    const chosenServices = state.services.filter(
      (s) => s.tenantId === tenantId && selectedServiceIds.includes(s.id)
    );
    const servicesTotal = chosenServices.reduce((sum, s) => sum + Number(s.price || 0), 0);

    const preDiscountSubtotal =
      effectiveNightly * nights * chosenRooms.length +
      mealPlan.extraPerNight * nights * chosenRooms.length +
      servicesTotal;

    let appliedDiscount = 0;
    let appliedCouponCode = '';
    if (couponCode && couponCode.trim()) {
      const check = validateCoupon({
        couponCode,
        tenantId,
        categoryId,
        subtotal: preDiscountSubtotal,
        coupons: state.coupons,
      });
      if (!check.valid) {
        return { ok: false, error: check.error };
      }
      appliedDiscount = check.discount;
      appliedCouponCode = check.coupon.code;
    }

    const pricing = calculatePricingBreakdown({
      nightlyRate: effectiveNightly,
      nights,
      roomCount: chosenRooms.length,
      extraServicesTotal: servicesTotal,
      mealPlanExtraPerNight: mealPlan.extraPerNight,
      discount: appliedDiscount,
      gstRateOverride: hotel.settings?.gstRate ?? null,
    });

    const isPayAtHotel = paymentMethod === 'Pay at Hotel';
    const bookingStatus = statusOverride || (isPayAtHotel ? 'Confirmed' : 'Confirmed');
    const paymentStatus = paymentStatusOverride || (isPayAtHotel ? 'Pending' : 'Paid');
    const paidAmount = paymentStatus === 'Paid' ? pricing.totalAmount : 0;

    const bookingId = `BK-2026-${Math.floor(4000 + Math.random() * 5999)}`;
    const paymentId = `PAY-${Math.floor(300000 + Math.random() * 699999)}`;

    // CRM upsert
    let existingGuest = state.guests.find(
      (g) =>
        g.tenantId === tenantId &&
        g.email.toLowerCase() === guestDetails.email.toLowerCase()
    );
    let guestId = existingGuest?.id;
    let updatedGuests = [...state.guests];
    if (!existingGuest) {
      guestId = `guest-${Date.now()}`;
      updatedGuests.push({
        id: guestId,
        tenantId,
        name: guestDetails.name,
        email: guestDetails.email.toLowerCase(),
        phone: guestDetails.phone,
        city: guestDetails.city || 'Mumbai',
        idType: guestDetails.idType || 'Passport',
        idNumber: guestDetails.idNumber || 'PENDING',
        vip: false,
        preferences: guestDetails.preferences || '',
        specialRequests: guestDetails.specialRequests || '',
        archived: false,
        createdAt: TODAY,
      });
    }

    const newBooking = {
      id: bookingId,
      tenantId,
      guestId,
      guestName: guestDetails.name,
      guestEmail: guestDetails.email.toLowerCase(),
      guestPhone: guestDetails.phone,
      categoryId,
      categoryName: category.name,
      assignedRoomIds: chosenRooms.map((r) => r.id),
      roomNumbers: chosenRooms.map((r) => r.roomNumber),
      checkIn,
      checkOut,
      nights,
      adults,
      children,
      roomCount: chosenRooms.length,
      mealPlanName: mealPlan.name,
      selectedServices: chosenServices.map((s) => ({ id: s.id, name: s.name, price: s.price })),
      extraCharges: [],
      couponCode: appliedCouponCode,
      pricing,
      paidAmount,
      status: bookingStatus,
      paymentStatus,
      source,
      notes: notes || guestDetails.specialRequests || '',
      createdAt: TODAY,
    };

    const newPayment = {
      id: paymentId,
      tenantId,
      bookingId,
      guestName: guestDetails.name,
      amount: pricing.totalAmount,
      method: paymentMethod,
      status: paymentStatus,
      date: TODAY,
      reference: `TXN${Math.floor(1000000 + Math.random() * 8999999)}`,
      gstAmount: pricing.gstAmount,
      notes: isPayAtHotel ? 'Payable upon arrival at Front Desk' : `Online checkout (${paymentMethod})`,
    };

    const updatedRooms = state.rooms.map((r) => {
      if (chosenRooms.some((cr) => cr.id === r.id) && checkIn === TODAY && bookingStatus === 'Confirmed') {
        return { ...r, status: 'Reserved' };
      }
      return r;
    });

    const updatedCoupons = appliedCouponCode
      ? state.coupons.map((c) =>
          c.code === appliedCouponCode ? { ...c, usedCount: (c.usedCount || 0) + 1 } : c
        )
      : state.coupons;

    const newNotification = {
      id: `ntf-${Date.now()}`,
      tenantId,
      category: 'Booking',
      title: `New Reservation ${bookingId}`,
      message: `${guestDetails.name} booked ${chosenRooms.length}× ${category.name} (${checkIn} to ${checkOut}).`,
      read: false,
      createdAt: TODAY,
    };

    setState((prev) => ({
      ...prev,
      guests: updatedGuests,
      bookings: [newBooking, ...prev.bookings],
      payments: [newPayment, ...prev.payments],
      rooms: updatedRooms,
      coupons: updatedCoupons,
      notifications: [newNotification, ...prev.notifications],
    }));

    showToast(`Reservation ${bookingId} confirmed.`);
    return { ok: true, booking: newBooking, payment: newPayment };
  };

  // ==================== CHECK-IN WORKFLOW (WORKFLOW 4) ====================
  const checkInBooking = ({ bookingId, assignedRoomId, advanceAmount = 0, paymentMethod = 'Credit Card' }) => {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };
    if (booking.status === 'Cancelled' || booking.status === 'No-show') {
      return { ok: false, error: 'Cannot check in a cancelled or no-show reservation.' };
    }
    if (booking.status === 'Checked-in') {
      return { ok: false, error: 'Guest is already checked in.' };
    }

    const roomIdsToUse = assignedRoomId ? [assignedRoomId] : booking.assignedRoomIds;
    const roomObjs = roomIdsToUse.map((id) => state.rooms.find((r) => r.id === id)).filter(Boolean);
    if (roomObjs.length === 0) {
      return { ok: false, error: 'Please assign a valid room before check-in.' };
    }
    for (const r of roomObjs) {
      if (r.status === 'Occupied' || r.status === 'Under Maintenance' || r.status === 'Out of Service') {
        return { ok: false, error: `Room ${r.roomNumber} is currently ${r.status}.` };
      }
    }

    const extraPaid = Number(advanceAmount || 0);
    const newPaidAmount = (booking.paidAmount || 0) + extraPaid;
    const newPayStatus =
      newPaidAmount >= booking.pricing.totalAmount
        ? 'Paid'
        : newPaidAmount > 0
        ? 'Partially Paid'
        : booking.paymentStatus;

    let addedPayment = null;
    if (extraPaid > 0) {
      addedPayment = {
        id: `PAY-${Math.floor(300000 + Math.random() * 699999)}`,
        tenantId: booking.tenantId,
        bookingId: booking.id,
        guestName: booking.guestName,
        amount: extraPaid,
        method: paymentMethod,
        status: 'Paid',
        date: TODAY,
        reference: `FD-${Math.floor(100000 + Math.random() * 899999)}`,
        gstAmount: Math.round((extraPaid * booking.pricing.gstRate) / (100 + booking.pricing.gstRate)),
        notes: 'Front Desk check-in advance settlement',
      };
    }

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'Checked-in',
              assignedRoomIds: roomIdsToUse,
              roomNumbers: roomObjs.map((r) => r.roomNumber),
              paidAmount: newPaidAmount,
              paymentStatus: newPayStatus,
            }
          : b
      ),
      rooms: prev.rooms.map((r) =>
        roomIdsToUse.includes(r.id) ? { ...r, status: 'Occupied' } : r
      ),
      payments: addedPayment ? [addedPayment, ...prev.payments] : prev.payments,
      notifications: [
        {
          id: `ntf-${Date.now()}`,
          tenantId: booking.tenantId,
          category: 'Front Desk',
          title: `Checked In: ${booking.guestName}`,
          message: `Room ${roomObjs.map((r) => r.roomNumber).join(', ')} is now Occupied.`,
          read: false,
          createdAt: TODAY,
        },
        ...prev.notifications,
      ],
    }));

    showToast(`${booking.guestName} checked into Room ${roomObjs.map((r) => r.roomNumber).join(', ')}.`);
    return { ok: true };
  };

  // ==================== CHECK-OUT WORKFLOW (WORKFLOW 5) ====================
  const checkOutBooking = ({ bookingId, extraChargesToAdd = [], paymentAmount = 0, paymentMethod = 'Credit Card' }) => {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };
    if (booking.status !== 'Checked-in') {
      return { ok: false, error: 'Only currently Checked-in bookings can be checked out.' };
    }

    const combinedExtras = [...(booking.extraCharges || []), ...extraChargesToAdd];
    const extrasSum =
      combinedExtras.reduce((sum, c) => sum + Number(c.amount || 0), 0) +
      (booking.selectedServices || []).reduce((sum, s) => sum + Number(s.price || 0), 0);

    const updatedPricing = calculatePricingBreakdown({
      nightlyRate: booking.pricing.nightlyRate,
      nights: booking.nights,
      roomCount: booking.roomCount,
      extraServicesTotal: extrasSum,
      mealPlanExtraPerNight: 0,
      discount: booking.pricing.discount,
      gstRateOverride: booking.pricing.gstRate,
    });

    const settledNow = Number(paymentAmount || 0);
    const totalPaid = (booking.paidAmount || 0) + settledNow;
    const finalPaymentStatus =
      totalPaid >= updatedPricing.totalAmount ? 'Paid' : totalPaid > 0 ? 'Partially Paid' : 'Pending';

    const newPayment =
      settledNow > 0
        ? {
            id: `PAY-${Math.floor(300000 + Math.random() * 699999)}`,
            tenantId: booking.tenantId,
            bookingId: booking.id,
            guestName: booking.guestName,
            amount: settledNow,
            method: paymentMethod,
            status: 'Paid',
            date: TODAY,
            reference: `CHKOUT-${Math.floor(100000 + Math.random() * 899999)}`,
            gstAmount: Math.round((settledNow * updatedPricing.gstRate) / (100 + updatedPricing.gstRate)),
            notes: 'Final checkout folio settlement',
          }
        : null;

    // Create housekeeping cleaning tasks for checked-out rooms
    const newHkTasks = (booking.assignedRoomIds || []).map((roomId, i) => {
      const rm = state.rooms.find((r) => r.id === roomId);
      return {
        id: `hk-${Date.now()}-${i}`,
        tenantId: booking.tenantId,
        roomId,
        roomNumber: rm?.roomNumber || '',
        taskType: 'Checkout Deep Cleaning',
        priority: 'High',
        status: 'Pending',
        assignedTo: '',
        checklist: [
          { label: 'Strip and replace all linens', done: false },
          { label: 'Sanitize bath & fixtures', done: false },
          { label: 'Restock amenities & minibar', done: false },
          { label: 'Final supervisor inspection', done: false },
        ],
        inspectionStatus: 'Pending',
        createdAt: TODAY,
      };
    });

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'Checked-out',
              extraCharges: combinedExtras,
              pricing: updatedPricing,
              paidAmount: totalPaid,
              paymentStatus: finalPaymentStatus,
            }
          : b
      ),
      rooms: prev.rooms.map((r) =>
        (booking.assignedRoomIds || []).includes(r.id) ? { ...r, status: 'Cleaning' } : r
      ),
      housekeepingTasks: [...newHkTasks, ...prev.housekeepingTasks],
      payments: newPayment ? [newPayment, ...prev.payments] : prev.payments,
      notifications: [
        {
          id: `ntf-${Date.now()}`,
          tenantId: booking.tenantId,
          category: 'Housekeeping',
          title: `Checkout Cleaning Queued: Room ${booking.roomNumbers.join(', ')}`,
          message: `${booking.guestName} checked out. Room moved to Cleaning & housekeeping task created.`,
          read: false,
          createdAt: TODAY,
        },
        ...prev.notifications,
      ],
    }));

    showToast(`${booking.guestName} checked out. Rooms queued for housekeeping.`);
    return { ok: true };
  };

  // ==================== RESERVATION CRUD ====================
  const updateBooking = (bookingId, updates) => {
    const existing = state.bookings.find((b) => b.id === bookingId);
    if (!existing) return { ok: false, error: 'Booking not found.' };

    const nextStatus = updates.status ?? existing.status;
    const nextCheckIn = updates.checkIn ?? existing.checkIn;
    const nextCheckOut = updates.checkOut ?? existing.checkOut;
    const nextCategoryId = updates.categoryId ?? existing.categoryId;
    const nextAssignedRoomIds = updates.assignedRoomIds ?? existing.assignedRoomIds;
    const hotel = state.hotels.find((h) => h.id === existing.tenantId);
    const category = state.roomCategories.find((c) => c.id === nextCategoryId) || {
      name: existing.categoryName,
      basePrice: existing.pricing.nightlyRate,
    };

    // Validate rooms if transitioning to Checked-in
    if (nextStatus === 'Checked-in' && existing.status !== 'Checked-in') {
      const targetRooms = nextAssignedRoomIds
        .map((id) => state.rooms.find((r) => r.id === id))
        .filter(Boolean);
      const blocked = targetRooms.find(
        (r) => r.status === 'Occupied' || r.status === 'Under Maintenance' || r.status === 'Out of Service'
      );
      if (blocked) {
        showToast(`Room ${blocked.roomNumber} is currently ${blocked.status}. Reassign room first.`, 'error');
        return { ok: false, error: `Room ${blocked.roomNumber} is ${blocked.status}.` };
      }
    }

    const datesOrCatChanged =
      nextCheckIn !== existing.checkIn ||
      nextCheckOut !== existing.checkOut ||
      nextCategoryId !== existing.categoryId ||
      nextAssignedRoomIds.length !== existing.assignedRoomIds.length;

    const nextNights = calculateNights(nextCheckIn, nextCheckOut);
    const nextRoomCount = Math.max(1, nextAssignedRoomIds.length || existing.roomCount);
    const nextNightlyRate =
      nextCategoryId !== existing.categoryId
        ? getEffectiveNightlyRate({
            basePrice: category.basePrice,
            rateRules: state.rateRules,
            tenantId: existing.tenantId,
            categoryId: nextCategoryId,
            checkIn: nextCheckIn,
          })
        : existing.pricing.nightlyRate;

    const extrasSum =
      (existing.extraCharges || []).reduce((sum, c) => sum + Number(c.amount || 0), 0) +
      (existing.selectedServices || []).reduce((sum, s) => sum + Number(s.price || 0), 0);

    const nextPricing = datesOrCatChanged
      ? calculatePricingBreakdown({
          nightlyRate: nextNightlyRate,
          nights: nextNights,
          roomCount: nextRoomCount,
          extraServicesTotal: extrasSum,
          mealPlanExtraPerNight: 0,
          discount: existing.pricing.discount || 0,
          gstRateOverride: hotel?.settings?.gstRate ?? existing.pricing.gstRate,
        })
      : existing.pricing;

    const nextRoomNumbers = nextAssignedRoomIds
      .map((rid) => state.rooms.find((r) => r.id === rid)?.roomNumber)
      .filter(Boolean);

    const nextPaidAmount =
      updates.paidAmount !== undefined ? Number(updates.paidAmount) : existing.paidAmount;
    const nextPaymentStatus =
      updates.paymentStatus ??
      (nextStatus === 'Cancelled' && nextPaidAmount > 0
        ? 'Refunded'
        : nextPaidAmount >= nextPricing.totalAmount
        ? 'Paid'
        : nextPaidAmount > 0
        ? 'Partially Paid'
        : existing.paymentStatus);

    const updatedBooking = {
      ...existing,
      ...updates,
      categoryId: nextCategoryId,
      categoryName: category.name,
      assignedRoomIds: nextAssignedRoomIds,
      roomNumbers: nextRoomNumbers.length > 0 ? nextRoomNumbers : existing.roomNumbers,
      roomCount: nextRoomCount,
      checkIn: nextCheckIn,
      checkOut: nextCheckOut,
      nights: nextNights,
      pricing: nextPricing,
      paidAmount: nextPaidAmount,
      paymentStatus: nextPaymentStatus,
      status: nextStatus,
    };

    // Sync rooms & housekeeping when status changes
    const prevRoomIds = existing.assignedRoomIds || [];
    const newHkTasks = [];
    if (nextStatus === 'Checked-out' && existing.status !== 'Checked-out') {
      nextAssignedRoomIds.forEach((roomId, i) => {
        const rm = state.rooms.find((r) => r.id === roomId);
        newHkTasks.push({
          id: `hk-${Date.now()}-${i}`,
          tenantId: existing.tenantId,
          roomId,
          roomNumber: rm?.roomNumber || '',
          taskType: 'Checkout Deep Cleaning',
          priority: 'High',
          status: 'Pending',
          assignedTo: '',
          checklist: [
            { label: 'Strip and replace all linens', done: false },
            { label: 'Sanitize bath & fixtures', done: false },
            { label: 'Restock amenities & minibar', done: false },
            { label: 'Final supervisor inspection', done: false },
          ],
          inspectionStatus: 'Pending',
          createdAt: TODAY,
        });
      });
    }

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
      rooms: prev.rooms.map((r) => {
        // Release old rooms if room assignment changed
        if (prevRoomIds.includes(r.id) && !nextAssignedRoomIds.includes(r.id)) {
          if (r.status === 'Reserved' || r.status === 'Occupied') {
            return { ...r, status: 'Available' };
          }
        }
        if (nextAssignedRoomIds.includes(r.id)) {
          if (nextStatus === 'Checked-in') return { ...r, status: 'Occupied' };
          if (nextStatus === 'Checked-out') return { ...r, status: 'Cleaning' };
          if (nextStatus === 'Confirmed' && nextCheckIn <= TODAY && r.status === 'Available') {
            return { ...r, status: 'Reserved' };
          }
          if ((nextStatus === 'Cancelled' || nextStatus === 'No-show' || nextStatus === 'Pending') && (r.status === 'Reserved' || r.status === 'Occupied')) {
            return { ...r, status: 'Available' };
          }
        }
        return r;
      }),
      housekeepingTasks: newHkTasks.length > 0 ? [...newHkTasks, ...prev.housekeepingTasks] : prev.housekeepingTasks,
      notifications:
        nextStatus !== existing.status
          ? [
              {
                id: `ntf-${Date.now()}`,
                tenantId: existing.tenantId,
                category: 'Booking',
                title: `${bookingId} Status → ${nextStatus}`,
                message: `${updatedBooking.guestName} (${updatedBooking.roomNumbers.join(', ')}) updated to ${nextStatus}.`,
                read: false,
                createdAt: TODAY,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
    }));

    showToast(`Reservation ${bookingId} updated (${nextStatus}).`);
    return { ok: true, booking: updatedBooking };
  };

  const cancelBooking = (bookingId, reason = 'Cancelled by request') => {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };
    if (booking.status === 'Checked-out') {
      return { ok: false, error: 'Completed stays cannot be cancelled.' };
    }

    const hadPaid = booking.paidAmount > 0;
    const refundTx = hadPaid
      ? {
          id: `PAY-${Math.floor(300000 + Math.random() * 699999)}`,
          tenantId: booking.tenantId,
          bookingId: booking.id,
          guestName: booking.guestName,
          amount: booking.paidAmount,
          method: 'Original Method',
          status: 'Refunded',
          date: TODAY,
          reference: `REF-${Math.floor(100000 + Math.random() * 899999)}`,
          gstAmount: 0,
          notes: `Refund initiated: ${reason}`,
        }
      : null;

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'Cancelled',
              paymentStatus: hadPaid ? 'Refunded' : 'Cancelled',
              notes: `${b.notes ? b.notes + ' · ' : ''}${reason}`,
            }
          : b
      ),
      rooms: prev.rooms.map((r) =>
        (booking.assignedRoomIds || []).includes(r.id) && r.status === 'Reserved'
          ? { ...r, status: 'Available' }
          : r
      ),
      payments: refundTx ? [refundTx, ...prev.payments] : prev.payments,
      notifications: [
        {
          id: `ntf-${Date.now()}`,
          tenantId: booking.tenantId,
          category: 'Cancellation',
          title: `Booking Cancelled: ${bookingId}`,
          message: `${booking.guestName} (${booking.roomNumbers.join(', ')}) cancelled.`,
          read: false,
          createdAt: TODAY,
        },
        ...prev.notifications,
      ],
    }));

    showToast(`Booking ${bookingId} cancelled.`);
    return { ok: true };
  };

  // ==================== ROOM CATEGORY & ROOM CRUD (WORKFLOW 2 + RULES 9, 10) ====================
  const saveRoomCategory = (tenantId, category) => {
    const isEdit = Boolean(category.id);
    const id = category.id || `cat-${Date.now()}`;
    const payload = { ...category, id, tenantId };
    setState((prev) => ({
      ...prev,
      roomCategories: isEdit
        ? prev.roomCategories.map((c) => (c.id === id ? payload : c))
        : [...prev.roomCategories, payload],
    }));
    showToast(isEdit ? 'Room category updated.' : 'Room category created.');
    return { ok: true, id };
  };

  const deleteRoomCategory = (categoryId) => {
    const activeRooms = state.rooms.filter((r) => r.categoryId === categoryId && !r.archived);
    if (activeRooms.length > 0) {
      showToast(
        `Cannot delete category linked to ${activeRooms.length} active room(s). Reassign rooms first.`,
        'error'
      );
      return { ok: false, error: 'Category has active rooms.' };
    }
    setState((prev) => ({
      ...prev,
      roomCategories: prev.roomCategories.filter((c) => c.id !== categoryId),
    }));
    showToast('Room category removed.');
    return { ok: true };
  };

  const saveRoom = (tenantId, roomData) => {
    const isEdit = Boolean(roomData.id);
    if (!isEdit) {
      const plan = getTenantPlan(tenantId);
      const currentCount = state.rooms.filter((r) => r.tenantId === tenantId && !r.archived).length;
      if (plan && currentCount >= plan.roomLimit) {
        showToast(
          `Room limit (${plan.roomLimit}) reached on ${plan.name} plan. Upgrade in Super Admin.`,
          'error'
        );
        return { ok: false, error: 'Plan room limit reached.' };
      }
    }
    const id = roomData.id || `room-${Date.now()}`;
    const payload = { ...roomData, id, tenantId, archived: false };
    setState((prev) => ({
      ...prev,
      rooms: isEdit
        ? prev.rooms.map((r) => (r.id === id ? payload : r))
        : [...prev.rooms, payload],
    }));
    showToast(isEdit ? `Room ${roomData.roomNumber} updated.` : `Room ${roomData.roomNumber} added.`);
    return { ok: true };
  };

  const deleteRoom = (roomId) => {
    const linkedActive = state.bookings.some(
      (b) =>
        (b.assignedRoomIds || []).includes(roomId) &&
        ['Pending', 'Confirmed', 'Checked-in'].includes(b.status)
    );
    if (linkedActive) {
      showToast('Cannot delete a room linked to active or upcoming bookings.', 'error');
      return { ok: false, error: 'Room linked to active bookings.' };
    }
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== roomId),
    }));
    showToast('Room deleted.');
    return { ok: true };
  };

  const updateRoomStatus = (roomId, status) => {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, status } : r)),
    }));
    showToast(`Room status set to ${status}.`);
  };

  const addBlockedDate = (tenantId, block) => {
    setState((prev) => ({
      ...prev,
      blockedDates: [...prev.blockedDates, { ...block, id: `blk-${Date.now()}`, tenantId }],
    }));
    showToast('Room availability block saved.');
  };

  const removeBlockedDate = (blockId) => {
    setState((prev) => ({
      ...prev,
      blockedDates: prev.blockedDates.filter((b) => b.id !== blockId),
    }));
    showToast('Date block removed.');
  };

  // ==================== HOUSEKEEPING WORKFLOW (WORKFLOW 6 + RULE 8) ====================
  const createHousekeepingTask = (tenantId, task) => {
    const rm = state.rooms.find((r) => r.id === task.roomId);
    const newTask = {
      ...task,
      id: `hk-${Date.now()}`,
      tenantId,
      roomNumber: rm?.roomNumber || task.roomNumber,
      checklist: task.checklist || [
        { label: 'Refresh linens & towels', done: false },
        { label: 'Sanitize marble surfaces', done: false },
        { label: 'Inspection complete', done: false },
      ],
      inspectionStatus: 'Pending',
      createdAt: TODAY,
    };
    setState((prev) => ({
      ...prev,
      housekeepingTasks: [newTask, ...prev.housekeepingTasks],
    }));
    showToast(`Housekeeping task created for Room ${newTask.roomNumber}.`);
  };

  const updateHousekeepingTask = (taskId, updates) => {
    const existing = state.housekeepingTasks.find((t) => t.id === taskId);
    if (!existing) return;
    const nextStatus = updates.status || existing.status;

    setState((prev) => ({
      ...prev,
      housekeepingTasks: prev.housekeepingTasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              ...updates,
              inspectionStatus: nextStatus === 'Completed' ? 'Approved' : t.inspectionStatus,
            }
          : t
      ),
      rooms:
        nextStatus === 'Completed'
          ? prev.rooms.map((r) =>
              r.id === existing.roomId && r.status !== 'Occupied'
                ? { ...r, status: 'Available' }
                : r
            )
          : prev.rooms,
    }));

    if (nextStatus === 'Completed') {
      showToast(`Room ${existing.roomNumber} cleaned & marked Available.`);
    } else {
      showToast('Housekeeping task updated.');
    }
  };

  const saveMaintenanceRequest = (tenantId, req) => {
    const isEdit = Boolean(req.id);
    const id = req.id || `mnt-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      maintenanceRequests: isEdit
        ? prev.maintenanceRequests.map((m) => (m.id === id ? { ...m, ...req } : m))
        : [{ ...req, id, tenantId, createdAt: TODAY }, ...prev.maintenanceRequests],
    }));
    showToast(isEdit ? 'Maintenance request updated.' : 'Maintenance request logged.');
  };

  const saveLostAndFound = (tenantId, item) => {
    const isEdit = Boolean(item.id);
    const id = item.id || `lf-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      lostAndFound: isEdit
        ? prev.lostAndFound.map((l) => (l.id === id ? { ...l, ...item } : l))
        : [{ ...item, id, tenantId, date: TODAY }, ...prev.lostAndFound],
    }));
    showToast('Lost & Found log updated.');
  };

  // ==================== GUESTS / CRM ====================
  const saveGuest = (tenantId, guestData) => {
    const isEdit = Boolean(guestData.id);
    const id = guestData.id || `guest-${Date.now()}`;
    const payload = { ...guestData, id, tenantId, archived: false, createdAt: guestData.createdAt || TODAY };
    setState((prev) => ({
      ...prev,
      guests: isEdit
        ? prev.guests.map((g) => (g.id === id ? payload : g))
        : [payload, ...prev.guests],
    }));
    showToast(isEdit ? 'Guest profile updated.' : 'Guest added to CRM.');
  };

  const archiveGuest = (guestId) => {
    setState((prev) => ({
      ...prev,
      guests: prev.guests.map((g) => (g.id === guestId ? { ...g, archived: !g.archived } : g)),
    }));
    showToast('Guest archive status updated.');
  };

  // ==================== STAFF MANAGEMENT ====================
  const saveEmployee = (tenantId, emp) => {
    const isEdit = Boolean(emp.id);
    if (!isEdit) {
      const plan = getTenantPlan(tenantId);
      const count = state.employees.filter((e) => e.tenantId === tenantId && e.active).length;
      if (plan && count >= plan.staffLimit) {
        showToast(`Staff limit (${plan.staffLimit}) reached on ${plan.name} plan.`, 'error');
        return { ok: false };
      }
    }
    const id = emp.id || `emp-${Date.now()}`;
    const payload = { ...emp, id, tenantId, joinedDate: emp.joinedDate || TODAY };
    setState((prev) => ({
      ...prev,
      employees: isEdit
        ? prev.employees.map((e) => (e.id === id ? payload : e))
        : [payload, ...prev.employees],
    }));
    showToast(isEdit ? 'Staff record updated.' : 'Employee onboarded.');
    return { ok: true };
  };

  // ==================== COUPONS & RATES ====================
  const saveCoupon = (tenantId, coupon) => {
    const isEdit = Boolean(coupon.id);
    const id = coupon.id || `cpn-${Date.now()}`;
    const payload = { ...coupon, id, tenantId: coupon.tenantId || tenantId, code: coupon.code.toUpperCase() };
    setState((prev) => ({
      ...prev,
      coupons: isEdit
        ? prev.coupons.map((c) => (c.id === id ? payload : c))
        : [payload, ...prev.coupons],
    }));
    showToast(isEdit ? 'Coupon updated.' : 'Coupon created.');
  };

  const deleteCoupon = (couponId) => {
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.filter((c) => c.id !== couponId),
    }));
    showToast('Coupon removed.');
  };

  const saveRateRule = (tenantId, rule) => {
    const isEdit = Boolean(rule.id);
    const id = rule.id || `rate-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      rateRules: isEdit
        ? prev.rateRules.map((r) => (r.id === id ? { ...r, ...rule } : r))
        : [{ ...rule, id, tenantId }, ...prev.rateRules],
    }));
    showToast('Pricing rule saved.');
  };

  const deleteRateRule = (ruleId) => {
    setState((prev) => ({
      ...prev,
      rateRules: prev.rateRules.filter((r) => r.id !== ruleId),
    }));
    showToast('Pricing rule removed.');
  };

  // ==================== PAYMENTS & BILLING ====================
  const recordManualPayment = (tenantId, { bookingId, amount, method, notes }) => {
    const booking = state.bookings.find((b) => b.id === bookingId && b.tenantId === tenantId);
    if (!booking) return { ok: false, error: 'Booking not found.' };
    const payAmt = Number(amount || 0);
    if (payAmt <= 0) return { ok: false, error: 'Amount must be greater than zero.' };

    const newPaid = (booking.paidAmount || 0) + payAmt;
    const status = newPaid >= booking.pricing.totalAmount ? 'Paid' : 'Partially Paid';

    const newTx = {
      id: `PAY-${Math.floor(300000 + Math.random() * 699999)}`,
      tenantId,
      bookingId,
      guestName: booking.guestName,
      amount: payAmt,
      method,
      status: 'Paid',
      date: TODAY,
      reference: `MAN-${Math.floor(100000 + Math.random() * 899999)}`,
      gstAmount: Math.round((payAmt * booking.pricing.gstRate) / (100 + booking.pricing.gstRate)),
      notes: notes || 'Manual payment recorded by accounts',
    };

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, paidAmount: newPaid, paymentStatus: status } : b
      ),
      payments: [newTx, ...prev.payments],
    }));
    showToast(`Recorded ${method} payment for ${bookingId}.`);
    return { ok: true };
  };

  const refundPayment = (paymentId) => {
    const tx = state.payments.find((p) => p.id === paymentId);
    if (!tx) return;
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) => (p.id === paymentId ? { ...p, status: 'Refunded' } : p)),
      bookings: prev.bookings.map((b) =>
        b.id === tx.bookingId ? { ...b, paymentStatus: 'Refunded' } : b
      ),
    }));
    showToast(`Refund simulated for ${paymentId}.`);
  };

  // ==================== RESTAURANT & SERVICES ====================
  const saveMenuItem = (tenantId, item) => {
    const isEdit = Boolean(item.id);
    const id = item.id || `menu-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      menuItems: isEdit
        ? prev.menuItems.map((m) => (m.id === id ? { ...m, ...item } : m))
        : [{ ...item, id, tenantId }, ...prev.menuItems],
    }));
    showToast('Menu item saved.');
  };

  const deleteMenuItem = (itemId) => {
    setState((prev) => ({
      ...prev,
      menuItems: prev.menuItems.filter((m) => m.id !== itemId),
    }));
    showToast('Menu item deleted.');
  };

  const createRoomServiceOrder = (tenantId, { bookingId, items }) => {
    const booking = state.bookings.find((b) => b.id === bookingId && b.tenantId === tenantId);
    if (!booking) return;
    const total = items.reduce((s, i) => s + Number(i.price) * Number(i.qty), 0);
    const order = {
      id: `ORD-${Math.floor(600 + Math.random() * 900)}`,
      tenantId,
      bookingId,
      roomNumber: booking.roomNumbers[0] || '—',
      guestName: booking.guestName,
      items,
      total,
      status: 'Pending',
      billedToRoom: false,
      createdAt: TODAY,
    };
    setState((prev) => ({
      ...prev,
      restaurantOrders: [order, ...prev.restaurantOrders],
    }));
    showToast(`Room service order ${order.id} created.`);
  };

  const updateOrderStatus = (orderId, status) => {
    setState((prev) => ({
      ...prev,
      restaurantOrders: prev.restaurantOrders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
    showToast(`Order ${orderId} marked ${status}.`);
  };

  const postOrderToGuestBill = (orderId) => {
    const order = state.restaurantOrders.find((o) => o.id === orderId);
    if (!order || order.billedToRoom) return;
    const booking = state.bookings.find((b) => b.id === order.bookingId);
    if (!booking) return;

    const newCharge = {
      id: `chg-${order.id}`,
      title: `In-Room Dining (${order.id})`,
      amount: order.total,
      date: TODAY,
    };
    const updatedExtras = [...(booking.extraCharges || []), newCharge];
    const extrasSum =
      updatedExtras.reduce((s, c) => s + Number(c.amount || 0), 0) +
      (booking.selectedServices || []).reduce((s, sv) => s + Number(sv.price || 0), 0);
    const updatedPricing = calculatePricingBreakdown({
      nightlyRate: booking.pricing.nightlyRate,
      nights: booking.nights,
      roomCount: booking.roomCount,
      extraServicesTotal: extrasSum,
      discount: booking.pricing.discount,
      gstRateOverride: booking.pricing.gstRate,
    });

    setState((prev) => ({
      ...prev,
      restaurantOrders: prev.restaurantOrders.map((o) =>
        o.id === orderId ? { ...o, billedToRoom: true, status: 'Delivered' } : o
      ),
      bookings: prev.bookings.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              extraCharges: updatedExtras,
              pricing: updatedPricing,
              paymentStatus: b.paidAmount >= updatedPricing.totalAmount ? 'Paid' : 'Partially Paid',
            }
          : b
      ),
    }));
    showToast(`Order ${orderId} posted to Room ${order.roomNumber} folio.`);
  };

  const saveService = (tenantId, service) => {
    const isEdit = Boolean(service.id);
    const id = service.id || `srv-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      services: isEdit
        ? prev.services.map((s) => (s.id === id ? { ...s, ...service } : s))
        : [{ ...service, id, tenantId }, ...prev.services],
    }));
    showToast('Guest service updated.');
  };

  const deleteService = (serviceId) => {
    setState((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== serviceId),
    }));
    showToast('Service removed.');
  };

  // ==================== HOTEL PROFILE & CMS (WORKFLOW 8) ====================
  const updateHotelProfile = (tenantId, updates) => {
    setState((prev) => ({
      ...prev,
      hotels: prev.hotels.map((h) => (h.id === tenantId ? { ...h, ...updates } : h)),
    }));
    showToast('Hotel profile & settings saved.');
  };

  const updateHotelCms = (tenantId, cmsUpdates, topLevelUpdates = {}) => {
    setState((prev) => ({
      ...prev,
      hotels: prev.hotels.map((h) =>
        h.id === tenantId
          ? {
              ...h,
              ...topLevelUpdates,
              cms: { ...h.cms, ...cmsUpdates },
            }
          : h
      ),
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          actor: auth.adminUser?.email || 'hotel-admin',
          role: 'Hotel Admin',
          action: 'Updated Public Website CMS',
          target: prev.hotels.find((h) => h.id === tenantId)?.name || tenantId,
          timestamp: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
        },
        ...prev.auditLogs,
      ],
    }));
    showToast('Public website CMS published.');
  };

  // ==================== NOTIFICATIONS ====================
  const markNotificationRead = (id) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = (tenantId) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.tenantId === tenantId || n.tenantId === 'ALL' ? { ...n, read: true } : n
      ),
    }));
    showToast('All notifications marked read.');
  };

  // ==================== CUSTOMER WISHLIST, REVIEWS & NEWSLETTER ====================
  const toggleWishlist = (tenantId) => {
    setState((prev) => {
      const exists = prev.wishlist.includes(tenantId);
      const next = exists ? prev.wishlist.filter((id) => id !== tenantId) : [...prev.wishlist, tenantId];
      showToast(exists ? 'Removed from saved properties.' : 'Saved to your wishlist.');
      return { ...prev, wishlist: next };
    });
  };

  const addReview = ({ tenantId, rating, title, comment }) => {
    const hotel = state.hotels.find((h) => h.id === tenantId);
    const review = {
      id: `rev-${Date.now()}`,
      tenantId,
      guestEmail: auth.customerUser?.email || 'guest@demo.com',
      guestName: auth.customerUser?.name || 'Guest Traveller',
      rating: Number(rating),
      title,
      comment,
      date: TODAY,
    };
    setState((prev) => ({
      ...prev,
      reviews: [review, ...prev.reviews],
      hotels: prev.hotels.map((h) =>
        h.id === tenantId
          ? { ...h, reviewCount: (h.reviewCount || 0) + 1 }
          : h
      ),
    }));
    showToast(`Thank you for reviewing ${hotel?.name || 'your stay'}.`);
  };

  const subscribeNewsletter = (email) => {
    setState((prev) => ({
      ...prev,
      newsletterSubscribers: Array.from(new Set([...prev.newsletterSubscribers, email.toLowerCase()])),
    }));
    showToast('Subscribed to Aurelia Palaces private dispatches.');
  };

  // ==================== SUPER ADMIN WORKFLOWS (WORKFLOWS 1 & 7) ====================
  const createTenantHotel = (form) => {
    const slug = slugify(form.slug || form.name);
    if (state.hotels.some((h) => h.slug === slug)) {
      showToast('A property with this URL slug already exists.', 'error');
      return { ok: false };
    }
    const tenantId = `tenant-${slug}-${Date.now().toString().slice(-4)}`;
    const plan = state.plans.find((p) => p.id === form.planId) || state.plans[1];
    const catDeluxeId = `cat-${tenantId}-deluxe`;
    const catSuiteId = `cat-${tenantId}-suite`;

    const newHotel = {
      id: tenantId,
      slug,
      name: form.name,
      city: form.city,
      state: form.state || 'Rajasthan',
      country: 'India',
      category: form.category || 'Heritage Palace',
      starRating: Number(form.starRating || 5),
      guestRating: 4.8,
      reviewCount: 1,
      startingPrice: Number(form.startingPrice || 16500),
      address: form.address || `${form.city}, India`,
      phone: form.phone || '+91 11 4000 5000',
      email: form.email || `concierge@${slug}.demo`,
      ownerEmail: form.ownerEmail.toLowerCase(),
      ownerName: form.ownerName,
      gstin: form.gstin || '08AAACN1234P1Z5',
      checkInTime: '14:00',
      checkOutTime: '12:00',
      status: 'Active',
      planId: plan.id,
      subscriptionStatus: 'Active',
      billingCycle: form.billingCycle || 'Monthly',
      nextBillingDate: addDays(TODAY, 30),
      createdAt: TODAY,
      logoText: form.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 3)
        .toUpperCase(),
      logoUrl: '',
      heroImage: IMAGES.jaipurHero,
      gallery: [IMAGES.jaipurHero, IMAGES.suiteInterior, IMAGES.fineDining, IMAGES.spaSanctuary],
      amenities: ['Concierge Service', 'Fine Dining', 'Ayurvedic Spa', 'High-Speed Wi-Fi'],
      description:
        form.description ||
        `A distinguished luxury sanctuary in ${form.city}, blending regional architectural heritage with curated five-star hospitality.`,
      shortTagline: `Luxury Sanctuary in ${form.city}`,
      restaurants: [{ name: 'The Heritage Pavilion', cuisine: 'Regional & Artisanal', timing: '07:00 – 23:00' }],
      spaName: 'Aurelia Wellness Sanctuary',
      poolDetails: 'Heated courtyard pool with private cabanas.',
      nearbyAttractions: [`${form.city} Historic Quarter (2.5 km)`],
      policies: {
        cancellation: 'Free cancellation up to 48 hours prior to arrival.',
        children: 'Children under 12 stay complimentary.',
        pets: 'Service animals welcome.',
        idProof: 'Valid Government Photo ID / Passport mandatory.',
      },
      socialLinks: { instagram: '', facebook: '' },
      settings: { currency: 'INR', gstRate: 18, autoAssignRooms: true, requireAdvancePercent: 25, invoicePrefix: 'INV' },
      cms: {
        primaryColor: '#542B32',
        accentColor: '#C4A46A',
        heroHeadline: `Welcome to ${form.name}`,
        heroSubheadline: `Timeless hospitality and curated suites in the heart of ${form.city}.`,
        aboutHeading: `The Spirit of ${form.city}`,
        aboutCopy: `Thoughtfully appointed residences designed for discerning travellers.`,
        footerNote: `${form.city} · Powered by Aurelia Hospitality Cloud`,
        seoTitle: `${form.name} | Luxury Stay in ${form.city}`,
        seoDescription: `Reserve rooms and suites directly at ${form.name}.`,
        featuredOfferBanner: 'Enjoy 10% off your first direct reservation with WELCOME10',
      },
    };

    const newCategories = [
      {
        id: catDeluxeId,
        tenantId,
        name: 'Deluxe Room',
        sizeSqFt: 460,
        bedType: 'King Bed',
        maxAdults: 2,
        maxChildren: 1,
        basePrice: Number(form.startingPrice || 16500),
        description: 'Signature heritage chamber with handcrafted furnishings and marble bath.',
        amenities: ['King Bed', 'Marble Bath', 'High-Speed Wi-Fi'],
        image: IMAGES.suiteInterior,
        mealPlans: [
          { id: 'ep', name: 'Room Only', extraPerNight: 0 },
          { id: 'cp', name: 'Breakfast Included', extraPerNight: 1800 },
        ],
      },
      {
        id: catSuiteId,
        tenantId,
        name: 'Executive Suite',
        sizeSqFt: 880,
        bedType: 'Four-Poster King',
        maxAdults: 3,
        maxChildren: 2,
        basePrice: Number(form.startingPrice || 16500) + 14000,
        description: 'Spacious suite with separate living salon and private terrace.',
        amenities: ['Living Salon', 'Private Terrace', 'Butler Service'],
        image: IMAGES.suiteInterior,
        mealPlans: [
          { id: 'cp', name: 'Breakfast Included', extraPerNight: 0 },
          { id: 'map', name: 'Half Board', extraPerNight: 4500 },
        ],
      },
    ];

    const newRooms = [
      { id: `room-${tenantId}-101`, tenantId, roomNumber: '101', floor: 'Floor 1', categoryId: catDeluxeId, status: 'Available', priceOverride: null, amenities: newCategories[0].amenities, notes: '', archived: false },
      { id: `room-${tenantId}-102`, tenantId, roomNumber: '102', floor: 'Floor 1', categoryId: catDeluxeId, status: 'Available', priceOverride: null, amenities: newCategories[0].amenities, notes: '', archived: false },
      { id: `room-${tenantId}-201`, tenantId, roomNumber: '201', floor: 'Floor 2', categoryId: catSuiteId, status: 'Available', priceOverride: null, amenities: newCategories[1].amenities, notes: '', archived: false },
    ];

    const newOwnerUser = {
      id: `usr-${Date.now()}`,
      name: form.ownerName,
      email: form.ownerEmail.toLowerCase(),
      role: 'Hotel Owner',
      tenantId,
      active: true,
      lastLogin: TODAY,
    };

    const subAmount = form.billingCycle === 'Yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const newSubPay = {
      id: `SPAY-${Math.floor(9100 + Math.random() * 899)}`,
      tenantId,
      hotelName: form.name,
      planName: plan.name,
      amount: subAmount,
      billingCycle: form.billingCycle || 'Monthly',
      status: 'Paid',
      date: TODAY,
      method: 'Corporate Card',
    };

    setState((prev) => ({
      ...prev,
      hotels: [newHotel, ...prev.hotels],
      roomCategories: [...prev.roomCategories, ...newCategories],
      rooms: [...prev.rooms, ...newRooms],
      platformUsers: [newOwnerUser, ...prev.platformUsers],
      subscriptionPayments: [newSubPay, ...prev.subscriptionPayments],
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          actor: auth.superAdminUser?.email || 'superadmin@hotelpro.demo',
          role: 'Super Admin',
          action: 'Onboarded New Hotel Tenant',
          target: `${form.name} (/${slug})`,
          timestamp: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
        },
        ...prev.auditLogs,
      ],
    }));

    showToast(`${form.name} onboarded and live at /${slug}`);
    return { ok: true, hotel: newHotel };
  };

  const updateTenantHotel = (tenantId, updates) => {
    setState((prev) => ({
      ...prev,
      hotels: prev.hotels.map((h) => (h.id === tenantId ? { ...h, ...updates } : h)),
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          actor: auth.superAdminUser?.email || 'superadmin@hotelpro.demo',
          role: 'Super Admin',
          action: updates.status ? `Changed Hotel Status to ${updates.status}` : 'Updated Tenant Hotel',
          target: prev.hotels.find((h) => h.id === tenantId)?.name || tenantId,
          timestamp: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
        },
        ...prev.auditLogs,
      ],
    }));
    showToast('Tenant record updated.');
  };

  const savePlan = (plan) => {
    const isEdit = Boolean(plan.id);
    const id = plan.id || `plan-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      plans: isEdit
        ? prev.plans.map((p) => (p.id === id ? { ...p, ...plan } : p))
        : [...prev.plans, { ...plan, id }],
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          actor: auth.superAdminUser?.email || 'superadmin@hotelpro.demo',
          role: 'Super Admin',
          action: isEdit ? 'Modified Subscription Plan' : 'Created Subscription Plan',
          target: plan.name,
          timestamp: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
        },
        ...prev.auditLogs,
      ],
    }));
    showToast(isEdit ? `Plan ${plan.name} updated.` : `Plan ${plan.name} created.`);
  };

  const updateTenantSubscription = (tenantId, { planId, subscriptionStatus, billingCycle }) => {
    const hotel = state.hotels.find((h) => h.id === tenantId);
    const plan = state.plans.find((p) => p.id === (planId || hotel?.planId));
    if (!hotel || !plan) return;

    const amount = (billingCycle || hotel.billingCycle) === 'Yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const shouldCharge = planId && planId !== hotel.planId;

    setState((prev) => ({
      ...prev,
      hotels: prev.hotels.map((h) =>
        h.id === tenantId
          ? {
              ...h,
              planId: plan.id,
              subscriptionStatus: subscriptionStatus || h.subscriptionStatus,
              billingCycle: billingCycle || h.billingCycle,
            }
          : h
      ),
      subscriptionPayments: shouldCharge
        ? [
            {
              id: `SPAY-${Math.floor(9100 + Math.random() * 899)}`,
              tenantId,
              hotelName: hotel.name,
              planName: plan.name,
              amount,
              billingCycle: billingCycle || hotel.billingCycle,
              status: 'Paid',
              date: TODAY,
              method: 'Plan Upgrade Settlement',
            },
            ...prev.subscriptionPayments,
          ]
        : prev.subscriptionPayments,
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          actor: auth.superAdminUser?.email || 'superadmin@hotelpro.demo',
          role: 'Super Admin',
          action: `Subscription Updated (${plan.name} · ${subscriptionStatus || hotel.subscriptionStatus})`,
          target: hotel.name,
          timestamp: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
        },
        ...prev.auditLogs,
      ],
    }));
    showToast(`Subscription updated for ${hotel.name}.`);
  };

  const refundSubscriptionPayment = (spayId) => {
    setState((prev) => ({
      ...prev,
      subscriptionPayments: prev.subscriptionPayments.map((s) =>
        s.id === spayId ? { ...s, status: 'Refunded' } : s
      ),
    }));
    showToast(`Subscription payment ${spayId} refunded.`);
  };

  const togglePlatformUserStatus = (userId) => {
    setState((prev) => ({
      ...prev,
      platformUsers: prev.platformUsers.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
    }));
    showToast('User access status updated.');
  };

  const saveSupportTicket = (ticket) => {
    const isEdit = Boolean(ticket.id);
    const id = ticket.id || `TKT-${Math.floor(200 + Math.random() * 799)}`;
    setState((prev) => ({
      ...prev,
      supportTickets: isEdit
        ? prev.supportTickets.map((t) => (t.id === id ? { ...t, ...ticket, updatedAt: TODAY } : t))
        : [{ ...ticket, id, updatedAt: TODAY }, ...prev.supportTickets],
    }));
    showToast(isEdit ? 'Support ticket updated.' : 'Support ticket created.');
  };

  const sendPlatformAnnouncement = ({ targetTenantId, title, message }) => {
    const newNtf = {
      id: `ntf-${Date.now()}`,
      tenantId: targetTenantId || 'ALL',
      category: 'Platform',
      title,
      message,
      read: false,
      createdAt: TODAY,
    };
    setState((prev) => ({
      ...prev,
      notifications: [newNtf, ...prev.notifications],
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          actor: auth.superAdminUser?.email || 'superadmin@hotelpro.demo',
          role: 'Super Admin',
          action: 'Sent Platform Announcement',
          target: targetTenantId === 'ALL' ? 'All Tenants' : targetTenantId,
          timestamp: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
        },
        ...prev.auditLogs,
      ],
    }));
    showToast('Platform notification dispatched.');
  };

  const updatePlatformSettings = (updates) => {
    setState((prev) => ({
      ...prev,
      platformSettings: { ...prev.platformSettings, ...updates },
    }));
    showToast('Platform configuration saved.');
  };

  const value = {
    state,
    auth,
    toasts,
    bookingDraft,
    setBookingDraft,
    showToast,
    dismissToast,
    resetDemoData,
    getTenantPlan,
    hasPlanFeature,
    loginCustomer,
    signupCustomer,
    updateCustomerProfile,
    logoutCustomer,
    loginHotelAdmin,
    switchAdminDemoRole,
    logoutHotelAdmin,
    loginSuperAdmin,
    logoutSuperAdmin,
    createBooking,
    checkInBooking,
    checkOutBooking,
    updateBooking,
    cancelBooking,
    saveRoomCategory,
    deleteRoomCategory,
    saveRoom,
    deleteRoom,
    updateRoomStatus,
    addBlockedDate,
    removeBlockedDate,
    createHousekeepingTask,
    updateHousekeepingTask,
    saveMaintenanceRequest,
    saveLostAndFound,
    saveGuest,
    archiveGuest,
    saveEmployee,
    saveCoupon,
    deleteCoupon,
    saveRateRule,
    deleteRateRule,
    recordManualPayment,
    refundPayment,
    saveMenuItem,
    deleteMenuItem,
    createRoomServiceOrder,
    updateOrderStatus,
    postOrderToGuestBill,
    saveService,
    deleteService,
    updateHotelProfile,
    updateHotelCms,
    markNotificationRead,
    markAllNotificationsRead,
    toggleWishlist,
    addReview,
    subscribeNewsletter,
    createTenantHotel,
    updateTenantHotel,
    savePlan,
    updateTenantSubscription,
    refundSubscriptionPayment,
    togglePlatformUserStatus,
    saveSupportTicket,
    sendPlatformAnnouncement,
    updatePlatformSettings,
  };

  return <HotelSaaSContext.Provider value={value}>{children}</HotelSaaSContext.Provider>;
}

export function useHotelSaaS() {
  const ctx = useContext(HotelSaaSContext);
  if (!ctx) {
    throw new Error('useHotelSaaS must be used within HotelSaaSProvider');
  }
  return ctx;
}
