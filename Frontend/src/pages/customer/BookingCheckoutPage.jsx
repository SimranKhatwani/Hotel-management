import React, { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Smartphone,
  Building,
  Landmark,
  ShieldCheck,
  Tag,
  Loader2,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import {
  TODAY,
  addDays,
  calculateNights,
  calculatePricingBreakdown,
  formatINR,
} from '../../utils/hotelLogic';
import { usePublicAvailability } from '../../services/usePublicAvailability';
import { customerApi, publicApi } from '../../services/hotelBackendApi';
import { extractErrorMessage } from '../../services/apiClients';
import { isValidMobileNumber, sanitizeMobileNumber } from '../../utils/mobileNumber';

export default function BookingCheckoutPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, auth, bookingDraft, createBooking, showToast } = useHotelSaaS();

  const activeHotels = state.hotels.filter((h) => h.status === 'Active');

  const initialHotelId =
    searchParams.get('hotelId') || bookingDraft.hotelId || activeHotels[0]?.id || '';
  const [hotelId, setHotelId] = useState(initialHotelId);

  const hotelCategories = state.roomCategories.filter((c) => c.tenantId === hotelId);
  const initialCatId =
    searchParams.get('categoryId') ||
    (hotelCategories.some((c) => c.id === bookingDraft.categoryId)
      ? bookingDraft.categoryId
      : hotelCategories[0]?.id || '');

  const [categoryId, setCategoryId] = useState(initialCatId);
  const [checkIn, setCheckIn] = useState(
    searchParams.get('checkIn') || bookingDraft.checkIn || addDays(TODAY, 1)
  );
  const [checkOut, setCheckOut] = useState(
    searchParams.get('checkOut') || bookingDraft.checkOut || addDays(TODAY, 3)
  );
  const [adults, setAdults] = useState(Number(searchParams.get('adults') || bookingDraft.adults || 2));
  const [children, setChildren] = useState(Number(searchParams.get('children') || bookingDraft.children || 0));
  const [roomCount, setRoomCount] = useState(Number(searchParams.get('rooms') || bookingDraft.roomCount || 1));
  const [mealPlanId, setMealPlanId] = useState(searchParams.get('mealPlan') || bookingDraft.mealPlanId || 'ep');

  // Guest Details
  const [guestName, setGuestName] = useState(auth.customerUser?.name || '');
  const [guestEmail, setGuestEmail] = useState(auth.customerUser?.email || '');
  const [guestPhone, setGuestPhone] = useState(sanitizeMobileNumber(auth.customerUser?.phone));
  const [guestCity, setGuestCity] = useState(auth.customerUser?.city || 'Mumbai');
  const [idType, setIdType] = useState('Passport');
  const [idNumber, setIdNumber] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  // Add-on Services & Coupon
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');

  // Step & Payment (Default to Pay at Hotel so front desk confirms/collects pending folio dues unless paid online upfront)
  const [step, setStep] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState('Pay at Hotel');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  useEffect(() => {
    if (activeHotels.length > 0 && (!hotelId || !activeHotels.some((h) => h.id === hotelId))) {
      setHotelId(activeHotels[0].id);
    }
  }, [hotelId, activeHotels]);

  useEffect(() => {
    if (hotelCategories.length > 0 && (!categoryId || !hotelCategories.some((c) => c.id === categoryId))) {
      setCategoryId(hotelCategories[0].id);
    }
  }, [categoryId, hotelCategories]);

  useEffect(() => {
    if (auth.customerUser) {
      if (!guestName) setGuestName(auth.customerUser.name || '');
      if (!guestEmail) setGuestEmail(auth.customerUser.email || '');
      if (!guestPhone) setGuestPhone(sanitizeMobileNumber(auth.customerUser.phone));
    }
  }, [auth.customerUser]);

  const hotel = activeHotels.find((h) => h.id === hotelId) || activeHotels[0];
  const category =
    state.roomCategories.find((c) => c.id === categoryId && c.tenantId === hotel?.id) ||
    hotelCategories[0];
  const hotelServices = state.services.filter((s) => s.tenantId === hotel?.id && s.available);

  const { loading: availLoading, categoriesById: liveAvailability } = usePublicAvailability({
    propertyId: hotel?.id,
    checkIn,
    checkOut,
    adults,
    numberOfRooms: roomCount,
  });

  useEffect(() => {
    if (!hotel?.id) {
      setAvailableCoupons([]);
      return undefined;
    }
    let active = true;
    publicApi
      .getCoupons(hotel.id)
      .then((res) => {
        if (active) setAvailableCoupons(res?.coupons || []);
      })
      .catch(() => {
        if (active) setAvailableCoupons([]);
      });
    return () => {
      active = false;
    };
  }, [hotel?.id]);

  const availInfo = category ? liveAvailability[category.id] : null;
  const availableCount = availInfo ? Number(availInfo.availableCount || 0) : 0;
  const nightlyRate = availInfo?.averageNightlyRate ?? category?.basePrice ?? 0;
  const nights = calculateNights(checkIn, checkOut);

  const activeMealPlans = availInfo?.mealPlans?.length ? availInfo.mealPlans : category?.mealPlans || [];
  const mealPlan = activeMealPlans.find((m) => m.id === mealPlanId) || {
    id: 'ep',
    name: 'Room Only',
    extraPerNight: 0,
  };

  const servicesTotal = hotelServices
    .filter((s) => selectedServiceIds.includes(s.id))
    .reduce((sum, s) => sum + Number(s.price || 0), 0);

  const preDiscountSubtotal =
    nightlyRate * nights * roomCount + mealPlan.extraPerNight * nights * roomCount + servicesTotal;

  const discountAmount = appliedCoupon?.discountAmount || 0;

  const pricing = calculatePricingBreakdown({
    nightlyRate,
    nights,
    roomCount,
    extraServicesTotal: servicesTotal,
    mealPlanExtraPerNight: mealPlan.extraPerNight,
    discount: discountAmount,
    gstRateOverride: hotel?.settings?.gstRate ?? null,
  });

  const handleHotelChange = (nextHotelId) => {
    setHotelId(nextHotelId);
    const nextCats = state.roomCategories.filter((c) => c.tenantId === nextHotelId);
    setCategoryId(nextCats[0]?.id || '');
    setSelectedServiceIds([]);
    setAppliedCoupon(null);
    setCouponError('');
  };

  const toggleService = (id) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleApplyCoupon = async (overrideCode = null) => {
    const rawCode = typeof overrideCode === 'string' ? overrideCode : couponInput;
    const code = rawCode.trim().toUpperCase();
    setCouponError('');
    if (!code) return;
    if (typeof overrideCode === 'string') {
      setCouponInput(code);
    }
    try {
      const payload = {
        propertyId: hotel?.id,
        code,
        bookingAmount: preDiscountSubtotal,
        categoryIds: category ? [category.id] : [],
        ...(guestEmail.trim() ? { guestEmail: guestEmail.trim() } : {}),
        ...(guestPhone.trim() ? { guestPhone: guestPhone.trim() } : {}),
      };
      const res = auth.customerUser
        ? await customerApi.validateCoupon(payload)
        : await publicApi.validateCoupon(hotel?.id, payload);
      const discount = Number(res?.discountAmount || 0);
      setAppliedCoupon({
        code,
        title: res?.coupon?.discountType === 'PERCENTAGE'
          ? `${res.coupon.discountValue}% Off`
          : res?.coupon?.discountValue
            ? `${formatINR(res.coupon.discountValue)} Off`
            : 'Offer',
        discountAmount: discount,
      });
      showToast(`Coupon ${code} applied (-${formatINR(discount)}).`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(extractErrorMessage(err, 'Invalid or inapplicable coupon code.'));
    }
  };

  const validateStep1 = () => {
    if (!hotel || !category) return false;
    if (availLoading) {
      showToast('Checking live suite availability, please wait a moment.');
      return false;
    }
    if (availableCount === 0) {
      showToast(`Rooms Full: No rooms available in ${category.name} for these dates.`, 'error');
      return false;
    }
    if (availableCount < roomCount) {
      showToast(`Only ${availableCount} room(s) available for these dates.`, 'error');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!guestName.trim() || !guestEmail.trim() || !guestPhone.trim()) {
      showToast('Please enter guest full name, email, and phone number.', 'error');
      return false;
    }
    if (!isValidMobileNumber(guestPhone)) {
      showToast('Enter a mobile number with exactly 10 digits.', 'error');
      return false;
    }
    return true;
  };

  const handleCompleteBooking = async () => {
    if (!validateStep1() || !validateStep2()) return;
    setPaymentError('');
    setProcessing(true);

    if (simulateFailure && paymentMethod !== 'Pay at Hotel') {
      setProcessing(false);
      setPaymentError(
        'Simulated gateway decline: Card issuer verification timed out. Uncheck "Simulate Payment Failure" or try another method to complete.'
      );
      return;
    }

    const res = await createBooking({
      tenantId: hotel.id,
      categoryId: category.id,
      checkIn,
      checkOut,
      adults,
      children,
      roomCount,
      guestDetails: {
        name: guestName.trim(),
        email: guestEmail.trim(),
        phone: guestPhone.trim(),
        city: guestCity.trim(),
        idType,
        idNumber: idNumber.trim() || 'VERIFIED-AT-DESK',
        specialRequests: specialRequests.trim(),
      },
      mealPlanId: mealPlan.id,
      selectedServiceIds,
      couponCode: appliedCoupon?.code || '',
      paymentMethod,
      source: 'Website',
    });

    setProcessing(false);
    if (!res.ok) {
      setPaymentError(res.error);
      return;
    }
    navigate(`/booking/confirmation/${res.booking.id}`);
  };

  return (
    <div className="bg-[#FBF9F5] min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <div className="text-[11px] tracking-[0.2em] uppercase text-[#8A6A33] font-semibold">
            Direct Palace Reservation
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1917] mt-1">
            Complete Your Stay Booking
          </h1>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { num: 1, title: '01. Suite & Dates' },
            { num: 2, title: '02. Guest & Services' },
            { num: 3, title: '03. Offers & Review' },
            { num: 4, title: '04. Payment' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step || (s.num === 2 && validateStep1()) || (s.num >= 3 && validateStep1() && validateStep2())) {
                  setStep(s.num);
                }
              }}
              className={`px-4 py-3 rounded-lg border text-left text-xs font-semibold transition-colors cursor-pointer ${
                step === s.num
                  ? 'bg-[#542B32] text-white border-[#542B32] shadow-sm'
                  : step > s.num
                  ? 'bg-white text-[#173F35] border-[#173F35]/35'
                  : 'bg-white/80 text-[#1C1917]/55 border-[#E6DEC8]'
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Main Flow */}
          <div className="lg:col-span-8 bg-white border border-[#E6DEC8] rounded-xl p-6 sm:p-8 space-y-6 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
            {step === 1 && (
              <div className="space-y-6">
                <h2 className="font-serif text-2xl text-[#1C1917]">
                  1. Select Suite, Dates &amp; Occupancy
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeHotels.length > 1 ? (
                    <div>
                      <label className="block text-xs font-semibold text-[#1C1917]/75 mb-1.5">
                        Luxury Property
                      </label>
                      <select
                        value={hotelId}
                        onChange={(e) => handleHotelChange(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg"
                      >
                        {activeHotels.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} ({h.city})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-[#1C1917]/75 mb-1.5">
                        Heritage Property
                      </label>
                      <div className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg font-medium text-[#1C1917]">
                        {hotel?.name} · {hotel?.city}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">
                      Room Category
                    </label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    >
                      {hotelCategories.map((c) => {
                        const dynamicRate = liveAvailability[c.id]?.averageNightlyRate ?? c.basePrice;
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name} — {formatINR(dynamicRate)}/night
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">Check-in Date</label>
                    <input
                      type="date"
                      min={TODAY}
                      value={checkIn}
                      onChange={(e) => {
                        const v = e.target.value;
                        setCheckIn(v);
                        if (checkOut <= v) setCheckOut(addDays(v, 1));
                      }}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">Check-out Date</label>
                    <input
                      type="date"
                      min={addDays(checkIn, 1)}
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">Adults</label>
                    <select
                      value={adults}
                      onChange={(e) => setAdults(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">Children</label>
                    <select
                      value={children}
                      onChange={(e) => setChildren(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    >
                      {[0, 1, 2, 3, 4].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">Rooms</label>
                    <select
                      value={roomCount}
                      onChange={(e) => setRoomCount(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    >
                      {[1, 2, 3, 4].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {category && (
                  <div className="p-4 rounded-md bg-[#F8F5EF] border border-[#EAE3D7] flex items-center justify-between gap-4">
                    <div className="text-sm">
                      <span className="font-semibold text-[#262522]">{category.name}</span>
                      <span className="text-xs text-[#262522]/65 block mt-0.5">
                        {availableCount} suite(s) available for {checkIn} to {checkOut}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        availLoading ? 'text-[#78716C]' : availableCount >= roomCount ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {availLoading
                        ? 'Checking…'
                        : availableCount === 0
                        ? 'Rooms Full'
                        : availableCount >= roomCount
                        ? 'Available'
                        : `Only ${availableCount} Left`}
                    </span>
                  </div>
                )}

                {activeMealPlans.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-2">
                      Select Meal Plan
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {activeMealPlans.map((mp) => (
                        <label
                          key={mp.id}
                          className={`p-3 rounded-md border text-xs cursor-pointer ${
                            mealPlan.id === mp.id
                              ? 'border-[#542B32] bg-[#542B32]/5'
                              : 'border-[#EAE3D7]'
                          }`}
                        >
                          <div className="flex items-center gap-2 font-semibold text-[#262522]">
                            <input
                              type="radio"
                              name="checkoutMealPlan"
                              checked={mealPlan.id === mp.id}
                              onChange={() => setMealPlanId(mp.id)}
                              className="accent-[#542B32]"
                            />
                            {mp.name}
                          </div>
                          <div className="text-[#542B32] mt-1 tabular-nums">
                            {mp.extraPerNight === 0 ? 'Included' : `+${formatINR(mp.extraPerNight)} / night`}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (validateStep1()) setStep(2);
                    }}
                    className="px-6 py-2.5 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-semibold rounded-md cursor-pointer"
                  >
                    Continue to Guest Details
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <h2 className="font-serif text-2xl text-[#262522]">2. Guest Information &amp; Bespoke Services</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">
                      Primary Guest Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g., Aarav Sharma"
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">
                      Mobile Phone *
                    </label>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      title="Enter exactly 10 digits"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(sanitizeMobileNumber(e.target.value))}
                      placeholder="10-digit mobile number"
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">City</label>
                    <input
                      type="text"
                      value={guestCity}
                      onChange={(e) => setGuestCity(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">
                      ID Document Type
                    </label>
                    <select
                      value={idType}
                      onChange={(e) => setIdType(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    >
                      <option value="Passport">Passport</option>
                      <option value="Aadhaar">Aadhaar Card</option>
                      <option value="Driving License">Driving License</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">
                      ID Number (Optional for Express Check-in)
                    </label>
                    <input
                      type="text"
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                      placeholder="Document number"
                      className="w-full px-3 py-2.5 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#262522]/75 mb-1.5">
                    Special Requests &amp; Preferences
                  </label>
                  <textarea
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Airport arrival timing, dietary notes, high floor preference..."
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                  />
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#262522]/75 mb-2">
                    Enhance Your Stay (Optional Add-on Services)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {hotelServices.map((srv) => {
                      const active = selectedServiceIds.includes(srv.id);
                      return (
                        <label
                          key={srv.id}
                          className={`flex items-start justify-between gap-3 p-3.5 rounded-md border cursor-pointer ${
                            active ? 'border-[#542B32] bg-[#542B32]/5' : 'border-[#EAE3D7]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() => toggleService(srv.id)}
                              className="mt-1 accent-[#542B32]"
                            />
                            <div>
                              <div className="text-sm font-medium text-[#262522]">{srv.name}</div>
                              <div className="text-xs text-[#262522]/65">{srv.category}</div>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[#542B32] tabular-nums shrink-0">
                            +{formatINR(srv.price)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {!auth.customerUser && (
                  <div className="p-4 rounded-md bg-[#FAF8F4] border border-[#E6DEC8] text-xs text-[#57534E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      Continuing as a Guest. Sign in or create an account if you want this booking saved to My Account.
                    </span>
                    <Link
                      to={`/auth/login?redirect=${encodeURIComponent(`/booking?hotelId=${hotel?.id || ''}&categoryId=${category?.id || ''}&checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}`)}`}
                      className="px-4 py-2 border border-[#542B32] text-[#542B32] font-semibold rounded-md shrink-0 text-center hover:bg-[#542B32]/5"
                    >
                      Sign In / Register
                    </Link>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-5 py-2.5 border border-[#EAE3D7] text-sm font-medium rounded-md cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (validateStep2()) setStep(3);
                    }}
                    className="px-6 py-2.5 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-semibold rounded-md cursor-pointer"
                  >
                    Continue to Offers &amp; Review
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <h2 className="font-serif text-2xl text-[#262522]">3. Promotional Codes &amp; Tariff Review</h2>

                <div className="p-5 bg-[#F8F5EF] border border-[#EAE3D7] rounded-md space-y-3">
                  <label className="block text-xs font-semibold text-[#262522]/80">
                    Have a Privilege or Coupon Code?
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-4 h-4 text-[#C4A46A] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Enter coupon code"
                        className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#EAE3D7] rounded-md font-mono uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      className="px-5 py-2 bg-[#173F35] hover:bg-[#102e26] text-white text-xs font-semibold rounded-md cursor-pointer"
                    >
                      Apply
                    </button>
                    {appliedCoupon && (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput('');
                        }}
                        className="px-3 py-2 text-xs text-red-700 border border-red-200 rounded-md cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {couponError && <p className="text-xs text-red-700">{couponError}</p>}
                  {appliedCoupon && (
                    <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {appliedCoupon.code} applied: {appliedCoupon.title} (-{formatINR(discountAmount)})
                    </p>
                  )}

                  {availableCoupons.length > 0 && (
                    <div className="pt-2 border-t border-[#E6DEC8] space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8A6A33]">
                        Available Coupons ({availableCoupons.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {availableCoupons.map((cp) => {
                          const isApplied = appliedCoupon?.code === cp.code;
                          const benefit = cp.discountType === 'PERCENTAGE'
                            ? `${cp.discountValue}% OFF`
                            : `${formatINR(cp.discountValue)} OFF`;
                          return (
                            <div
                              key={cp._id || cp.code}
                              className={`flex items-center justify-between gap-2 p-2.5 rounded-md border text-xs ${
                                isApplied
                                  ? 'bg-emerald-50 border-emerald-300'
                                  : 'bg-white border-[#E6DEC8]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-[#1C1917]">{cp.code}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#FAF3E0] text-[#854D0E] font-semibold text-[10px]">
                                    {benefit}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#57534E] mt-0.5 truncate">
                                  {cp.minimumBookingAmount > 0 ? `Min ${formatINR(cp.minimumBookingAmount)}` : 'No min spend'}
                                  {cp.maximumDiscount ? ` · Max ${formatINR(cp.maximumDiscount)}` : ''}
                                  {cp.conditionType === 'FIRST_BOOKING'
                                    ? ' · 1st Booking Only'
                                    : cp.perUserLimit
                                    ? ` · Max ${cp.perUserLimit}×/guest`
                                    : ''}
                                  {cp.validUntil ? ` · Till ${new Date(cp.validUntil).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleApplyCoupon(cp.code)}
                                className={`px-3 py-1.5 rounded font-semibold shrink-0 cursor-pointer ${
                                  isApplied
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-[#542B32] hover:bg-[#3f1f25] text-white'
                                }`}
                              >
                                {isApplied ? 'Applied' : 'Apply'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border border-[#EAE3D7] rounded-md divide-y divide-[#EAE3D7] text-sm">
                  <div className="p-4 flex justify-between">
                    <span className="text-[#262522]/75">Guest</span>
                    <span className="font-medium">{guestName} ({guestEmail})</span>
                  </div>
                  <div className="p-4 flex justify-between">
                    <span className="text-[#262522]/75">Stay Dates</span>
                    <span className="font-medium tabular-nums">
                      {checkIn} → {checkOut} ({nights} {nights === 1 ? 'night' : 'nights'})
                    </span>
                  </div>
                  <div className="p-4 flex justify-between">
                    <span className="text-[#262522]/75">Accommodation</span>
                    <span className="font-medium">
                      {roomCount}× {category?.name} ({mealPlan.name})
                    </span>
                  </div>
                </div>

                {!auth.customerUser && (
                  <div className="p-4 rounded-md bg-[#FAF8F4] border border-[#E6DEC8] text-xs text-[#57534E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      Continuing as a Guest. Sign in or create an account if you want this booking saved to My Account.
                    </span>
                    <Link
                      to={`/auth/login?redirect=${encodeURIComponent(`/booking?hotelId=${hotel?.id || ''}&categoryId=${category?.id || ''}&checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}`)}`}
                      className="px-4 py-2 border border-[#542B32] text-[#542B32] font-semibold rounded-md shrink-0 text-center hover:bg-[#542B32]/5"
                    >
                      Sign In / Register
                    </Link>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-2.5 border border-[#EAE3D7] text-sm font-medium rounded-md cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="px-6 py-2.5 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-semibold rounded-md cursor-pointer"
                  >
                    Proceed to Payment
                  </button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl text-[#262522]">4. Select Payment Method</h2>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#173F35] font-medium">
                    <ShieldCheck className="w-4 h-4" /> Simulated Checkout
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'UPI', label: 'UPI (GPay / PhonePe / BHIM)', icon: Smartphone },
                    { id: 'Credit Card', label: 'Credit Card (Visa / Mastercard / Amex)', icon: CreditCard },
                    { id: 'Debit Card', label: 'Debit Card', icon: CreditCard },
                    { id: 'Net Banking', label: 'Net Banking', icon: Landmark },
                    { id: 'Pay at Hotel', label: 'Pay at Hotel (Front Desk Settlement)', icon: Building },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <label
                        key={m.id}
                        className={`flex items-center gap-3 p-4 rounded-md border cursor-pointer ${
                          paymentMethod === m.id
                            ? 'border-[#542B32] bg-[#542B32]/5'
                            : 'border-[#EAE3D7]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === m.id}
                          onChange={() => setPaymentMethod(m.id)}
                          className="accent-[#542B32]"
                        />
                        <Icon className="w-4 h-4 text-[#542B32]" />
                        <span className="text-sm font-medium">{m.label}</span>
                      </label>
                    );
                  })}
                </div>

                {paymentMethod !== 'Pay at Hotel' && (
                  <div className="p-4 rounded-md bg-[#F8F5EF] border border-[#EAE3D7] space-y-3">
                    <div className="text-xs font-semibold text-[#262522]/75">
                      Demo Gateway Details ({paymentMethod})
                    </div>
                    {paymentMethod === 'UPI' ? (
                      <input
                        type="text"
                        defaultValue="aarav.sharma@okhdfcbank"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#EAE3D7] rounded-md"
                        placeholder="yourname@upi"
                      />
                    ) : paymentMethod === 'Net Banking' ? (
                      <select className="w-full px-3 py-2 text-sm bg-white border border-[#EAE3D7] rounded-md">
                        <option>HDFC Bank Private Banking</option>
                        <option>ICICI Wealth Management</option>
                        <option>State Bank of India</option>
                        <option>Axis Bank Burgundy</option>
                      </select>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="text"
                          defaultValue="4532 •••• •••• 8891"
                          className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-[#EAE3D7] rounded-md font-mono"
                        />
                        <input
                          type="text"
                          defaultValue="09/29"
                          className="px-3 py-2 text-sm bg-white border border-[#EAE3D7] rounded-md font-mono"
                        />
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-xs text-[#262522]/70 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={simulateFailure}
                        onChange={(e) => setSimulateFailure(e.target.checked)}
                        className="accent-[#542B32]"
                      />
                      <span>Test failure flow (simulate declined gateway response)</span>
                    </label>
                  </div>
                )}

                {paymentError && (
                  <div className="p-4 rounded-md bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-900">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{paymentError}</span>
                  </div>
                )}

                {!auth.customerUser && (
                  <div className="p-4 rounded-md bg-[#FAF8F4] border border-[#E6DEC8] text-xs text-[#57534E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      Continuing as a Guest. Sign in or create an account if you want this booking saved to My Account.
                    </span>
                    <Link
                      to={`/auth/login?redirect=${encodeURIComponent(`/booking?hotelId=${hotel?.id || ''}&categoryId=${category?.id || ''}&checkIn=${checkIn}&checkOut=${checkOut}&rooms=${roomCount}`)}`}
                      className="px-4 py-2 border border-[#542B32] text-[#542B32] font-semibold rounded-md shrink-0 text-center hover:bg-[#542B32]/5"
                    >
                      Sign In / Register
                    </Link>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => setStep(3)}
                    className="px-5 py-2.5 border border-[#EAE3D7] text-sm font-medium rounded-md cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={handleCompleteBooking}
                    className="inline-flex items-center gap-2 px-7 py-3 bg-[#542B32] hover:bg-[#3f1f25] text-white text-sm font-semibold rounded-md cursor-pointer disabled:opacity-60"
                  >
                    {processing && <Loader2 className="w-4 h-4 animate-spin" />}
                    {processing
                      ? 'Processing Reservation...'
                      : paymentMethod === 'Pay at Hotel'
                      ? 'Confirm Pay-at-Hotel Reservation'
                      : `Pay ${formatINR(pricing.totalAmount)} & Confirm`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Summary Card */}
          <aside className="lg:col-span-4 bg-white border border-[#E6DEC8] rounded-xl overflow-hidden sticky top-24 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
            {hotel && (
              <div className="aspect-[16/9] overflow-hidden">
                <SafeImage src={category?.image || hotel.heroImage} alt={hotel.name} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="p-6 space-y-5">
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] text-[#8A6A33] font-semibold">
                  {hotel?.name}
                </div>
                <div className="font-serif text-xl text-[#1C1917] mt-0.5">{category?.name}</div>
                <div className="text-xs text-[#57534E] mt-1 tabular-nums">
                  {checkIn} → {checkOut} · {nights} {nights === 1 ? 'night' : 'nights'} · {roomCount}{' '}
                  {roomCount === 1 ? 'room' : 'rooms'}
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[#E6DEC8] text-sm">
                <div className="flex justify-between">
                  <span className="text-[#57534E]">
                    Room Tariff ({formatINR(nightlyRate)} × {nights}n × {roomCount})
                  </span>
                  <span className="tabular-nums font-medium">{formatINR(pricing.roomSubtotal)}</span>
                </div>
                {availInfo && category && nightlyRate !== category.basePrice && (
                  <div className="text-[11px] text-[#8A6A33] bg-[#FBF9F5] border border-[#E6DEC8] rounded px-2.5 py-1.5">
                    Dynamic pricing applied (Base {formatINR(category.basePrice)}/nt → Avg {formatINR(nightlyRate)}/nt)
                  </div>
                )}
                {pricing.mealPlanTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#57534E]">Meal Plan ({mealPlan.name})</span>
                    <span className="tabular-nums font-medium">{formatINR(pricing.mealPlanTotal)}</span>
                  </div>
                )}
                {pricing.extrasTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#57534E]">Additional Services</span>
                    <span className="tabular-nums font-medium">{formatINR(pricing.extrasTotal)}</span>
                  </div>
                )}
                {pricing.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount ({appliedCoupon?.code})</span>
                    <span className="tabular-nums font-medium">-{formatINR(pricing.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#57534E]">GST ({pricing.gstRate}%)</span>
                  <span className="tabular-nums font-medium">{formatINR(pricing.gstAmount)}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E6DEC8] flex items-baseline justify-between">
                <span className="text-sm font-semibold text-[#1C1917]">Total Payable</span>
                <span className="font-serif text-2xl text-[#542B32] tabular-nums">
                  {formatINR(pricing.totalAmount)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
