import { IMAGES, HOTEL_GALLERY_DEFAULTS } from './assets';
import { TODAY, addDays, calculateNights, calculatePricingBreakdown } from '../utils/hotelLogic';

export function buildSeedData() {
  const plans = [
    {
      id: 'plan-starter',
      name: 'Starter',
      tagline: 'For boutique heritage havelis',
      monthlyPrice: 4999,
      yearlyPrice: 49990,
      roomLimit: 15,
      staffLimit: 8,
      active: true,
      features: {
        websiteCms: false,
        restaurantPos: false,
        advancedReports: false,
        coupons: true,
        housekeeping: true,
        multiRoleStaff: false,
        apiAccess: false,
      },
      description: 'Essential reservations, front desk check-in/out, and guest folio billing.',
    },
    {
      id: 'plan-professional',
      name: 'Professional',
      tagline: 'For full-service heritage properties',
      monthlyPrice: 14999,
      yearlyPrice: 149990,
      roomLimit: 40,
      staffLimit: 25,
      active: true,
      features: {
        websiteCms: true,
        restaurantPos: true,
        advancedReports: true,
        coupons: true,
        housekeeping: true,
        multiRoleStaff: true,
        apiAccess: false,
      },
      description: 'Complete PMS with live Website CMS, Room Service POS, and GST Analytics.',
    },
    {
      id: 'plan-enterprise',
      name: 'Enterprise',
      tagline: 'For flagship five-star palace resorts',
      monthlyPrice: 34999,
      yearlyPrice: 349990,
      roomLimit: 200,
      staffLimit: 150,
      active: true,
      features: {
        websiteCms: true,
        restaurantPos: true,
        advancedReports: true,
        coupons: true,
        housekeeping: true,
        multiRoleStaff: true,
        apiAccess: true,
      },
      description: 'Complete hospitality suite, custom branding, and priority concierge SLA.',
    },
  ];

  // Single flagship heritage hotel (not multiple branches)
  const hotels = [
    {
      id: 'tenant-jaipur',
      slug: 'royal-palace-jaipur',
      name: 'Royal Palace Jaipur',
      city: 'Jaipur',
      state: 'Rajasthan',
      country: 'India',
      category: 'Heritage Palace',
      starRating: 5,
      guestRating: 4.9,
      reviewCount: 428,
      startingPrice: 18500,
      address: 'Bhawani Singh Road, Rambagh Circle, Jaipur 302005',
      phone: '+91 141 238 5700',
      email: 'concierge@royalpalacejaipur.demo',
      ownerEmail: 'admin@royalpalace.demo',
      ownerName: 'Maharajkumar Devraj Singh',
      gstin: '08AAACR5055K1Z7',
      checkInTime: '14:00',
      checkOutTime: '12:00',
      status: 'Active',
      planId: 'plan-enterprise',
      subscriptionStatus: 'Active',
      billingCycle: 'Yearly',
      nextBillingDate: '2027-04-01',
      createdAt: '2025-04-01',
      logoText: 'RPJ',
      logoUrl: '',
      heroImage: IMAGES.jaipurHero,
      gallery: [
        IMAGES.jaipurHero,
        IMAGES.suiteInterior,
        IMAGES.fineDining,
        IMAGES.spaSanctuary,
      ],
      amenities: [
        'Royal Butler Service',
        'Ayurvedic Spa Sanctuary',
        'Heated Courtyard Pool',
        'Fine Dining Darbar',
        'Chauffeur Vintage Fleet',
        'Private Helipad',
        'Complimentary High-Speed Wi-Fi',
        '24-Hour In-Suite Dining',
      ],
      description:
        'An iconic 19th-century sandstone palace nestled amidst 47 acres of Mughal-inspired gardens in Jaipur. Hand-carved jharokhas, serene reflecting pools, and timeless Rajputana hospitality define every stay.',
      shortTagline: '19th-Century Sandstone Palace & Mughal Gardens',
      restaurants: [
        { name: 'Suvarna Mahal', cuisine: 'Royal Rajasthani & Frontier', timing: '19:00 – 23:30' },
        { name: 'The Verandah Courtyard', cuisine: 'All-Day Artisanal & High Tea', timing: '07:00 – 23:00' },
      ],
      spaName: 'Kaya Kalp Royal Spa',
      poolDetails: 'Marble-lined outdoor courtyard pool with private cabanas and temperature control.',
      nearbyAttractions: [
        'Hawa Mahal (4.2 km)',
        'Amber Fort (13.5 km)',
        'City Palace Museum (3.8 km)',
        'Johari Bazaar (4.0 km)',
      ],
      policies: {
        cancellation: 'Free cancellation up to 72 hours prior to arrival. Within 72 hours, one night tariff applies.',
        children: 'Children under 12 stay complimentary with existing bedding.',
        pets: 'Service animals welcome; pets permitted in garden suites with prior notice.',
        idProof: 'Valid Government Photo ID / Passport required at check-in.',
      },
      socialLinks: {
        instagram: 'https://instagram.com/royalpalacejaipur',
        facebook: 'https://facebook.com/royalpalacejaipur',
      },
      settings: {
        currency: 'INR',
        gstRate: 18,
        autoAssignRooms: true,
        requireAdvancePercent: 25,
        invoicePrefix: 'RPJ-INV',
      },
      cms: {
        primaryColor: '#542B32',
        accentColor: '#C4A46A',
        heroHeadline: 'Where Rajputana Royalty Meets Timeless Stillness',
        heroSubheadline:
          'Step through carved sandstone colonnades into 47 acres of quiet gardens, candlelit courtyards, and bespoke palace suites in the heart of Jaipur.',
        aboutHeading: 'A Living Palace Since 1835',
        aboutCopy:
          'Restored with museum-grade craftsmanship, Royal Palace Jaipur pairs heritage architecture with quiet modern comfort, curated culinary traditions, and intuitive butler service.',
        footerNote: 'Royal Palace Jaipur · Bhawani Singh Road, Jaipur',
        seoTitle: 'Royal Palace Jaipur | Five-Star Heritage Palace Hotel',
        seoDescription: 'Book heritage palace suites, royal dining, and ayurvedic spa retreats in Jaipur.',
        featuredOfferBanner: 'Winter Palace Escape: Complimentary Royal High Tea & 10% off with WELCOME10',
      },
    },
  ];

  // 4 Room Categories for Royal Palace Jaipur
  const roomCategories = [
    {
      id: 'cat-jpr-deluxe',
      tenantId: 'tenant-jaipur',
      name: 'Deluxe Room',
      sizeSqFt: 480,
      bedType: 'King Bed',
      maxAdults: 2,
      maxChildren: 1,
      basePrice: 18500,
      description: 'Sunlit palace chamber overlooking lush rose gardens with carved sandstone archways and marble bath.',
      amenities: ['Garden View', 'Soaking Tub', 'King Bed', 'Butler Call', 'Espresso Bar'],
      image: IMAGES.suiteInterior,
      mealPlans: [
        { id: 'ep', name: 'Room Only', extraPerNight: 0 },
        { id: 'cp', name: 'Royal Breakfast Included', extraPerNight: 1800 },
        { id: 'map', name: 'Half Board (Breakfast & Dinner)', extraPerNight: 4800 },
      ],
    },
    {
      id: 'cat-jpr-premium',
      tenantId: 'tenant-jaipur',
      name: 'Premium Room',
      sizeSqFt: 620,
      bedType: 'King or Twin Canopy',
      maxAdults: 3,
      maxChildren: 1,
      basePrice: 24500,
      description: 'Expansive courtyard-facing sanctuary featuring private jharokha seating alcove and artisanal frescoes.',
      amenities: ['Courtyard View', 'Jharokha Alcove', 'Walk-in Closet', 'Rain Shower', 'Evening Turndown'],
      image: IMAGES.jaipurHero,
      mealPlans: [
        { id: 'ep', name: 'Room Only', extraPerNight: 0 },
        { id: 'cp', name: 'Royal Breakfast Included', extraPerNight: 1800 },
        { id: 'map', name: 'Half Board (Breakfast & Dinner)', extraPerNight: 4800 },
      ],
    },
    {
      id: 'cat-jpr-exec',
      tenantId: 'tenant-jaipur',
      name: 'Executive Suite',
      sizeSqFt: 980,
      bedType: 'Four-Poster King',
      maxAdults: 3,
      maxChildren: 2,
      basePrice: 38000,
      description: 'Separate drawing room, private terrace overlooking the reflecting pool, and dedicated 24-hour butler.',
      amenities: ['Private Terrace', 'Separate Living Room', '24h Butler', 'Airport Transfer', 'Bar Cabinet'],
      image: IMAGES.suiteInterior,
      mealPlans: [
        { id: 'ep', name: 'Room Only', extraPerNight: 0 },
        { id: 'cp', name: 'Royal Breakfast Included', extraPerNight: 2000 },
        { id: 'map', name: 'Half Board (Breakfast & Dinner)', extraPerNight: 5500 },
      ],
    },
    {
      id: 'cat-jpr-pres',
      tenantId: 'tenant-jaipur',
      name: 'Presidential Suite',
      sizeSqFt: 2200,
      bedType: 'Maharaja Four-Poster King',
      maxAdults: 4,
      maxChildren: 2,
      basePrice: 78000,
      description: 'Former royal apartment featuring private dining hall, plunge terrace, hand-painted gold leaf domes, and chauffeur Rolls-Royce.',
      amenities: ['Private Plunge Pool', 'Dining Salon', 'Chauffeur Transfer', 'Master Spa Bath', 'Private Library'],
      image: IMAGES.suiteInterior,
      mealPlans: [
        { id: 'cp', name: 'Royal Breakfast Included', extraPerNight: 0 },
        { id: 'map', name: 'Half Board Royal Feast', extraPerNight: 6500 },
      ],
    },
  ];

  // 20 rooms for Royal Palace Jaipur
  const rooms = [];
  const categoryDistribution = [
    ...Array(7).fill('cat-jpr-deluxe'),
    ...Array(6).fill('cat-jpr-premium'),
    ...Array(5).fill('cat-jpr-exec'),
    ...Array(2).fill('cat-jpr-pres'),
  ];
  categoryDistribution.forEach((catId, idx) => {
    const floor = Math.floor(idx / 5) + 1;
    const numOnFloor = (idx % 5) + 1;
    const roomNumber = `${floor}0${numOnFloor}`;
    const cat = roomCategories.find((c) => c.id === catId);
    let status = 'Available';
    if (idx === 17) status = 'Cleaning';
    if (idx === 18) status = 'Under Maintenance';
    if (idx === 19) status = 'Out of Service';
    rooms.push({
      id: `room-jpr-${roomNumber}`,
      tenantId: 'tenant-jaipur',
      roomNumber,
      floor: `Floor ${floor}`,
      categoryId: catId,
      status,
      priceOverride: null,
      amenities: cat.amenities,
      notes: idx >= 18 ? 'Scheduled heritage woodwork polish' : '',
      archived: false,
    });
  });

  // Guests for Royal Palace Jaipur
  const guestSeeds = [
    { id: 'guest-1', tenantId: 'tenant-jaipur', name: 'Aarav Sharma', email: 'guest@demo.com', phone: '+91 98201 45210', city: 'New Delhi', idType: 'Passport', idNumber: 'Z4829104', vip: true, preferences: 'Rose petals turndown, extra feather pillows', specialRequests: 'Quiet garden-facing wing' },
    { id: 'guest-2', tenantId: 'tenant-jaipur', name: 'Meera Kapoor', email: 'meera.kapoor@example.in', phone: '+91 98112 77340', city: 'Mumbai', idType: 'Aadhaar', idNumber: 'XXXX-XXXX-4912', vip: true, preferences: 'Vegan breakfast options', specialRequests: 'Early check-in if possible' },
    { id: 'guest-3', tenantId: 'tenant-jaipur', name: 'Vikramaditya Rao', email: 'vikram.rao@example.in', phone: '+91 98450 11239', city: 'Bengaluru', idType: 'Passport', idNumber: 'M9182736', vip: false, preferences: 'Firm mattress, espresso pods', specialRequests: 'Airport sedan pickup' },
    { id: 'guest-4', tenantId: 'tenant-jaipur', name: 'Ananya Deshmukh', email: 'ananya.d@example.in', phone: '+91 98230 66104', city: 'Pune', idType: 'Driving License', idNumber: 'MH12-20190042', vip: false, preferences: 'High floor courtyard view', specialRequests: 'Anniversary cake setup' },
    { id: 'guest-5', tenantId: 'tenant-jaipur', name: 'Siddharth Verma', email: 'siddharth.v@example.in', phone: '+91 98711 88420', city: 'Gurugram', idType: 'Passport', idNumber: 'P7728190', vip: true, preferences: 'Newspaper at 7 AM', specialRequests: 'Hypoallergenic linens' },
    { id: 'guest-6', tenantId: 'tenant-jaipur', name: 'Nandini Iyer', email: 'nandini.iyer@example.in', phone: '+91 98401 33918', city: 'Chennai', idType: 'Aadhaar', idNumber: 'XXXX-XXXX-8231', vip: false, preferences: 'Filter coffee in morning', specialRequests: 'Spa appointment at 4 PM' },
    { id: 'guest-7', tenantId: 'tenant-jaipur', name: 'Kabir Oberoi', email: 'kabir.oberoi@example.in', phone: '+91 98100 55412', city: 'Chandigarh', idType: 'Passport', idNumber: 'K3301928', vip: false, preferences: 'Late checkout preferred', specialRequests: '' },
    { id: 'guest-8', tenantId: 'tenant-jaipur', name: 'Priyanka Chatterjee', email: 'priyanka.c@example.in', phone: '+91 98300 44291', city: 'Kolkata', idType: 'Aadhaar', idNumber: 'XXXX-XXXX-1190', vip: false, preferences: 'Herbal tea assortment', specialRequests: 'Adjoining room preferred' },
    { id: 'guest-9', tenantId: 'tenant-jaipur', name: 'Arjun Malhotra', email: 'arjun.m@example.in', phone: '+91 98204 71209', city: 'Mumbai', idType: 'Passport', idNumber: 'N4490123', vip: true, preferences: 'Chauffeur transfer', specialRequests: 'Private dinner at courtyard' },
    { id: 'guest-10', tenantId: 'tenant-jaipur', name: 'Diya Sengupta', email: 'diya.s@example.in', phone: '+91 98311 22901', city: 'Kolkata', idType: 'Aadhaar', idNumber: 'XXXX-XXXX-6620', vip: false, preferences: 'Low floor preferred', specialRequests: '' },
    { id: 'guest-11', tenantId: 'tenant-jaipur', name: 'Raghavendra Joshi', email: 'raghav.joshi@example.in', phone: '+91 98290 55012', city: 'Jaipur', idType: 'Driving License', idNumber: 'RJ14-20201189', vip: false, preferences: 'Local sightseeing concierge', specialRequests: '' },
    { id: 'guest-12', tenantId: 'tenant-jaipur', name: 'Ishaanvi Nair', email: 'ishaanvi.n@example.in', phone: '+91 98470 91234', city: 'Kochi', idType: 'Passport', idNumber: 'L8192031', vip: true, preferences: 'Ayurvedic bath salts', specialRequests: 'Honeymoon floral decor' },
    { id: 'guest-13', tenantId: 'tenant-jaipur', name: 'Devika Singhania', email: 'devika.s@example.in', phone: '+91 98209 33120', city: 'Mumbai', idType: 'Passport', idNumber: 'R5561209', vip: true, preferences: 'Champagne welcome', specialRequests: 'Butler service' },
    { id: 'guest-14', tenantId: 'tenant-jaipur', name: 'Pranav Kulkarni', email: 'pranav.k@example.in', phone: '+91 98220 77812', city: 'Pune', idType: 'Aadhaar', idNumber: 'XXXX-XXXX-3391', vip: false, preferences: 'Early breakfast tray', specialRequests: '' },
  ];

  const guests = guestSeeds.map((g) => ({ ...g, archived: false, createdAt: '2026-06-15' }));

  // 14 realistic bookings covering every status for Royal Palace Jaipur
  const rawBookingTemplates = [
    { id: 'BK-2026-1001', tenantId: 'tenant-jaipur', guestId: 'guest-1', categoryId: 'cat-jpr-exec', roomIds: ['room-jpr-303'], checkIn: addDays(TODAY, -1), checkOut: addDays(TODAY, 2), adults: 2, children: 0, status: 'Checked-in', paymentStatus: 'Paid', source: 'Website', extras: 4500, notes: 'VIP arrival completed' },
    { id: 'BK-2026-1002', tenantId: 'tenant-jaipur', guestId: 'guest-2', categoryId: 'cat-jpr-premium', roomIds: ['room-jpr-203'], checkIn: TODAY, checkOut: addDays(TODAY, 3), adults: 2, children: 1, status: 'Confirmed', paymentStatus: 'Partially Paid', source: 'Website', extras: 2500, notes: 'Today arrival — vegan breakfast requested' },
    { id: 'BK-2026-1003', tenantId: 'tenant-jaipur', guestId: 'guest-3', categoryId: 'cat-jpr-deluxe', roomIds: ['room-jpr-101'], checkIn: TODAY, checkOut: addDays(TODAY, 2), adults: 2, children: 0, status: 'Confirmed', paymentStatus: 'Paid', source: 'Phone', extras: 3000, notes: 'Today arrival — sedan dispatched' },
    { id: 'BK-2026-1004', tenantId: 'tenant-jaipur', guestId: 'guest-4', categoryId: 'cat-jpr-deluxe', roomIds: ['room-jpr-102'], checkIn: addDays(TODAY, -3), checkOut: TODAY, adults: 2, children: 0, status: 'Checked-in', paymentStatus: 'Partially Paid', source: 'Website', extras: 6200, notes: 'Today departure — pending balance at checkout' },
    { id: 'BK-2026-1005', tenantId: 'tenant-jaipur', guestId: 'guest-5', categoryId: 'cat-jpr-pres', roomIds: ['room-jpr-404'], checkIn: addDays(TODAY, -2), checkOut: TODAY, adults: 2, children: 1, status: 'Checked-in', paymentStatus: 'Paid', source: 'Admin', extras: 8500, notes: 'Today departure — VIP suite' },
    { id: 'BK-2026-1006', tenantId: 'tenant-jaipur', guestId: 'guest-6', categoryId: 'cat-jpr-deluxe', roomIds: ['room-jpr-103'], checkIn: addDays(TODAY, 4), checkOut: addDays(TODAY, 7), adults: 2, children: 0, status: 'Pending', paymentStatus: 'Pending', source: 'Website', extras: 0, notes: 'Awaiting UPI settlement' },
    { id: 'BK-2026-1007', tenantId: 'tenant-jaipur', guestId: 'guest-7', categoryId: 'cat-jpr-premium', roomIds: ['room-jpr-204'], checkIn: addDays(TODAY, 6), checkOut: addDays(TODAY, 9), adults: 2, children: 0, status: 'Confirmed', paymentStatus: 'Paid', source: 'Walk-in', extras: 0, notes: '' },
    { id: 'BK-2026-1008', tenantId: 'tenant-jaipur', guestId: 'guest-8', categoryId: 'cat-jpr-deluxe', roomIds: ['room-jpr-104'], checkIn: addDays(TODAY, -12), checkOut: addDays(TODAY, -9), adults: 2, children: 1, status: 'Checked-out', paymentStatus: 'Paid', source: 'Website', extras: 3200, notes: 'Completed past stay' },
    { id: 'BK-2026-1009', tenantId: 'tenant-jaipur', guestId: 'guest-1', categoryId: 'cat-jpr-premium', roomIds: ['room-jpr-205'], checkIn: addDays(TODAY, -22), checkOut: addDays(TODAY, -19), adults: 2, children: 0, status: 'Checked-out', paymentStatus: 'Paid', source: 'Website', extras: 5400, notes: 'Past heritage getaway' },
    { id: 'BK-2026-1010', tenantId: 'tenant-jaipur', guestId: 'guest-9', categoryId: 'cat-jpr-exec', roomIds: ['room-jpr-304'], checkIn: addDays(TODAY, 10), checkOut: addDays(TODAY, 12), adults: 2, children: 0, status: 'Cancelled', paymentStatus: 'Refunded', source: 'Website', extras: 0, notes: 'Guest rescheduled trip' },
    { id: 'BK-2026-1011', tenantId: 'tenant-jaipur', guestId: 'guest-12', categoryId: 'cat-jpr-exec', roomIds: ['room-jpr-305'], checkIn: addDays(TODAY, 2), checkOut: addDays(TODAY, 5), adults: 2, children: 0, status: 'Pending', paymentStatus: 'Pending', source: 'Phone', extras: 0, notes: 'Honeymoon floral request — awaiting confirmation' },
    { id: 'BK-2026-1012', tenantId: 'tenant-jaipur', guestId: 'guest-13', categoryId: 'cat-jpr-pres', roomIds: ['room-jpr-405'], checkIn: addDays(TODAY, 5), checkOut: addDays(TODAY, 8), adults: 3, children: 0, status: 'Confirmed', paymentStatus: 'Paid', source: 'Admin', extras: 6000, notes: 'Royal chauffeur requested' },
    { id: 'BK-2026-1013', tenantId: 'tenant-jaipur', guestId: 'guest-1', categoryId: 'cat-jpr-premium', roomIds: ['room-jpr-203'], checkIn: addDays(TODAY, 9), checkOut: addDays(TODAY, 12), adults: 2, children: 0, status: 'Confirmed', paymentStatus: 'Paid', source: 'Website', extras: 0, notes: 'Upcoming winter stay for Aarav Sharma' },
    { id: 'BK-2026-1014', tenantId: 'tenant-jaipur', guestId: 'guest-14', categoryId: 'cat-jpr-deluxe', roomIds: ['room-jpr-105'], checkIn: addDays(TODAY, -6), checkOut: addDays(TODAY, -4), adults: 1, children: 0, status: 'Checked-out', paymentStatus: 'Paid', source: 'Walk-in', extras: 1800, notes: 'Completed business stay' },
  ];

  const bookings = rawBookingTemplates.map((tpl) => {
    const guest = guests.find((g) => g.id === tpl.guestId);
    const cat = roomCategories.find((c) => c.id === tpl.categoryId);
    const nights = calculateNights(tpl.checkIn, tpl.checkOut);
    const pricing = calculatePricingBreakdown({
      nightlyRate: cat.basePrice,
      nights,
      roomCount: tpl.roomIds.length,
      extraServicesTotal: tpl.extras,
      mealPlanExtraPerNight: 0,
      discount: 0,
    });
    const paidAmount =
      tpl.paymentStatus === 'Paid'
        ? pricing.totalAmount
        : tpl.paymentStatus === 'Partially Paid'
        ? Math.round(pricing.totalAmount * 0.4)
        : 0;

    tpl.roomIds.forEach((rId) => {
      const rm = rooms.find((r) => r.id === rId);
      if (rm) {
        if (tpl.status === 'Checked-in') rm.status = 'Occupied';
        else if (tpl.status === 'Confirmed' && tpl.checkIn === TODAY) rm.status = 'Reserved';
      }
    });

    return {
      id: tpl.id,
      tenantId: tpl.tenantId,
      guestId: tpl.guestId,
      guestName: guest.name,
      guestEmail: guest.email,
      guestPhone: guest.phone,
      categoryId: tpl.categoryId,
      categoryName: cat.name,
      assignedRoomIds: tpl.roomIds,
      roomNumbers: tpl.roomIds.map((rid) => rooms.find((r) => r.id === rid)?.roomNumber).filter(Boolean),
      checkIn: tpl.checkIn,
      checkOut: tpl.checkOut,
      nights,
      adults: tpl.adults,
      children: tpl.children,
      roomCount: tpl.roomIds.length,
      mealPlanName: 'Room Only',
      selectedServices: [],
      extraCharges: tpl.extras > 0 ? [{ id: `chg-${tpl.id}`, title: 'Heritage Dining & Spa Folio', amount: tpl.extras, date: tpl.checkIn }] : [],
      couponCode: '',
      pricing,
      paidAmount,
      status: tpl.status,
      paymentStatus: tpl.paymentStatus,
      source: tpl.source,
      notes: tpl.notes,
      createdAt: addDays(tpl.checkIn, -5),
    };
  });

  const payments = bookings.map((b, idx) => {
    const methods = ['Credit Card', 'UPI', 'Debit Card', 'Net Banking', 'Pay at Hotel'];
    return {
      id: `PAY-${202601 + idx}`,
      tenantId: b.tenantId,
      bookingId: b.id,
      guestName: b.guestName,
      amount: b.paymentStatus === 'Pending' ? b.pricing.totalAmount : b.paidAmount || b.pricing.totalAmount,
      method: methods[idx % methods.length],
      status: b.paymentStatus,
      date: b.createdAt,
      reference: `TXN${984120 + idx * 17}`,
      gstAmount: b.pricing.gstAmount,
      notes: b.paymentStatus === 'Refunded' ? 'Refund processed to original payment method' : 'Room reservation folio',
    };
  });

  const subscriptionPayments = [
    { id: 'SPAY-9001', tenantId: 'tenant-jaipur', hotelName: 'Royal Palace Jaipur', planName: 'Enterprise', amount: 349990, billingCycle: 'Yearly', status: 'Paid', date: '2026-04-01', method: 'Net Banking' },
    { id: 'SPAY-9002', tenantId: 'tenant-jaipur', hotelName: 'Royal Palace Jaipur', planName: 'Enterprise', amount: 34999, billingCycle: 'Monthly', status: 'Paid', date: '2026-03-01', method: 'Corporate Card' },
    { id: 'SPAY-9003', tenantId: 'tenant-jaipur', hotelName: 'Royal Palace Jaipur', planName: 'Enterprise', amount: 34999, billingCycle: 'Monthly', status: 'Refunded', date: '2026-02-20', method: 'Credit Card' },
  ];

  const coupons = [
    {
      id: 'cpn-1',
      tenantId: 'ALL',
      code: 'WELCOME10',
      title: 'Royal Welcome Privilege',
      discountType: 'Percentage',
      discountValue: 10,
      minBookingAmount: 15000,
      maxDiscount: 6000,
      startDate: '2026-01-01',
      expiryDate: '2027-12-31',
      usageLimit: 500,
      usedCount: 42,
      applicableCategoryIds: ['ALL'],
      active: true,
    },
    {
      id: 'cpn-2',
      tenantId: 'ALL',
      code: 'LUXURY500',
      title: 'Direct Booking Instant Credit',
      discountType: 'Fixed',
      discountValue: 5000,
      minBookingAmount: 20000,
      maxDiscount: 5000,
      startDate: '2026-01-01',
      expiryDate: '2027-12-31',
      usageLimit: 300,
      usedCount: 28,
      applicableCategoryIds: ['ALL'],
      active: true,
    },
    {
      id: 'cpn-3',
      tenantId: 'tenant-jaipur',
      code: 'HERITAGE15',
      title: 'Winter Suite Privilege',
      discountType: 'Percentage',
      discountValue: 15,
      minBookingAmount: 30000,
      maxDiscount: 12000,
      startDate: '2026-10-01',
      expiryDate: '2027-03-31',
      usageLimit: 100,
      usedCount: 14,
      applicableCategoryIds: ['cat-jpr-exec', 'cat-jpr-pres'],
      active: true,
    },
    {
      id: 'cpn-4',
      tenantId: 'tenant-jaipur',
      code: 'PALACE2000',
      title: 'Direct Dining & Spa Credit',
      discountType: 'Fixed',
      discountValue: 2000,
      minBookingAmount: 18000,
      maxDiscount: 2000,
      startDate: '2026-01-01',
      expiryDate: '2027-12-31',
      usageLimit: 250,
      usedCount: 31,
      applicableCategoryIds: ['ALL'],
      active: true,
    },
    {
      id: 'cpn-5',
      tenantId: 'ALL',
      code: 'MONSOON25',
      title: 'Monsoon Archive Offer',
      discountType: 'Percentage',
      discountValue: 25,
      minBookingAmount: 25000,
      maxDiscount: 10000,
      startDate: '2026-06-01',
      expiryDate: '2026-09-30',
      usageLimit: 100,
      usedCount: 84,
      applicableCategoryIds: ['ALL'],
      active: false,
    },
  ];

  const depts = [
    { dept: 'Management', role: 'General Manager' },
    { dept: 'Reception', role: 'Front Office Manager' },
    { dept: 'Reception', role: 'Duty Receptionist' },
    { dept: 'Housekeeping', role: 'Executive Housekeeper' },
    { dept: 'Housekeeping', role: 'Room Attendant' },
    { dept: 'Housekeeping', role: 'Room Attendant' },
    { dept: 'Accounts', role: 'Finance Controller' },
    { dept: 'Restaurant', role: 'Executive Chef' },
    { dept: 'Restaurant', role: 'Sommelier & Captain' },
    { dept: 'Maintenance', role: 'Chief Engineer' },
  ];
  const jaipurStaff = [
    'Rajeshwar Rathore', 'Sunita Shekhawat', 'Maheshwari Chouhan', 'Kavita Solanki', 'Dinesh Meena',
    'Rekha Kumawat', 'Prakash Agarwal', 'Chef Ranveer Bhati', 'Deepak Saini', 'Harish Choudhary',
  ];

  const employees = jaipurStaff.map((name, i) => {
    const d = depts[i];
    return {
      id: `emp-tenant-jaipur-${i + 1}`,
      tenantId: 'tenant-jaipur',
      name,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@royalpalace.demo`,
      phone: `+91 9820${i} ${11200 + i * 31}`,
      department: d.dept,
      role: d.role,
      active: true,
      permissions:
        d.dept === 'Management'
          ? ['all']
          : d.dept === 'Reception'
          ? ['reservations', 'frontDesk', 'guests']
          : d.dept === 'Housekeeping'
          ? ['housekeeping', 'rooms']
          : d.dept === 'Accounts'
          ? ['payments', 'reports']
          : d.dept === 'Restaurant'
          ? ['restaurant']
          : ['rooms', 'housekeeping'],
      joinedDate: '2025-05-10',
    };
  });

  const housekeepingTasks = [
    { id: 'hk-1', tenantId: 'tenant-jaipur', roomId: 'room-jpr-402', roomNumber: '402', taskType: 'Deep Cleaning', priority: 'High', status: 'In Progress', assignedTo: 'Dinesh Meena', checklist: [{ label: 'Sanitize marble bath', done: true }, { label: 'Fresh ivory linens', done: true }, { label: 'Restock brass minibar', done: false }], inspectionStatus: 'Pending', createdAt: TODAY },
    { id: 'hk-2', tenantId: 'tenant-jaipur', roomId: 'room-jpr-102', roomNumber: '102', taskType: 'Checkout Turndown Prep', priority: 'Normal', status: 'Assigned', assignedTo: 'Rekha Kumawat', checklist: [{ label: 'Strip linens', done: false }, { label: 'Vacuum Persian rug', done: false }], inspectionStatus: 'Pending', createdAt: TODAY },
    { id: 'hk-3', tenantId: 'tenant-jaipur', roomId: 'room-jpr-303', roomNumber: '303', taskType: 'Occupied Refresh', priority: 'Normal', status: 'Completed', assignedTo: 'Kavita Solanki', checklist: [{ label: 'Towel & robe refresh', done: true }, { label: 'Evening incense & florals', done: true }], inspectionStatus: 'Approved', createdAt: TODAY },
    { id: 'hk-4', tenantId: 'tenant-jaipur', roomId: 'room-jpr-203', roomNumber: '203', taskType: 'VIP Arrival Inspection', priority: 'High', status: 'Completed', assignedTo: 'Kavita Solanki', checklist: [{ label: 'Welcome platter placed', done: true }, { label: 'Temperature set 21°C', done: true }], inspectionStatus: 'Approved', createdAt: TODAY },
    { id: 'hk-5', tenantId: 'tenant-jaipur', roomId: 'room-jpr-105', roomNumber: '105', taskType: 'Standard Audit', priority: 'Low', status: 'Pending', assignedTo: '', checklist: [{ label: 'Dust jharokha carvings', done: false }], inspectionStatus: 'Pending', createdAt: TODAY },
  ];

  const maintenanceRequests = [
    { id: 'mnt-1', tenantId: 'tenant-jaipur', roomNumber: '403', title: 'AC thermostat calibration', priority: 'High', status: 'In Progress', reportedBy: 'Dinesh Meena', createdAt: TODAY },
    { id: 'mnt-2', tenantId: 'tenant-jaipur', roomNumber: '204', title: 'Jharokha brass latch polishing', priority: 'Normal', status: 'Open', reportedBy: 'Rekha Kumawat', createdAt: addDays(TODAY, -1) },
  ];

  const lostAndFound = [
    { id: 'lf-1', tenantId: 'tenant-jaipur', item: 'Gold Cufflinks Pair', location: 'Room 104', foundBy: 'Rekha Kumawat', date: addDays(TODAY, -4), status: 'Claimed' },
    { id: 'lf-2', tenantId: 'tenant-jaipur', item: 'Leica Lens Cap', location: 'Verandah Courtyard', foundBy: 'Dinesh Meena', date: addDays(TODAY, -2), status: 'In Vault' },
  ];

  const menuItems = [
    { id: 'menu-1', tenantId: 'tenant-jaipur', name: 'Dal Baati Churma Royal', category: 'Royal Mains', price: 1450, veg: true, available: true },
    { id: 'menu-2', tenantId: 'tenant-jaipur', name: 'Laal Maas Heritage', category: 'Royal Mains', price: 1950, veg: false, available: true },
    { id: 'menu-3', tenantId: 'tenant-jaipur', name: 'Saffron Malai Ghevar', category: 'Desserts', price: 950, veg: true, available: true },
    { id: 'menu-4', tenantId: 'tenant-jaipur', name: 'Darjeeling First Flush High Tea', category: 'Beverages', price: 1200, veg: true, available: true },
    { id: 'menu-5', tenantId: 'tenant-jaipur', name: 'Rajasthani Breakfast Thali', category: 'Breakfast', price: 1650, veg: true, available: true },
    { id: 'menu-6', tenantId: 'tenant-jaipur', name: 'Tandoori Smoked Paneer Tikka', category: 'Appetizers', price: 1150, veg: true, available: true },
    { id: 'menu-7', tenantId: 'tenant-jaipur', name: 'Kesar Cardamom Artisanal Coffee', category: 'Beverages', price: 650, veg: true, available: true },
    { id: 'menu-8', tenantId: 'tenant-jaipur', name: 'Truffle Wild Mushroom Khichdi', category: 'Royal Mains', price: 1650, veg: true, available: true },
  ];

  const restaurantOrders = [
    { id: 'ORD-501', tenantId: 'tenant-jaipur', bookingId: 'BK-2026-1001', roomNumber: '303', guestName: 'Aarav Sharma', items: [{ name: 'Dal Baati Churma Royal', qty: 2, price: 1450 }], total: 2900, status: 'Delivered', billedToRoom: true, createdAt: TODAY },
    { id: 'ORD-502', tenantId: 'tenant-jaipur', bookingId: 'BK-2026-1004', roomNumber: '102', guestName: 'Ananya Deshmukh', items: [{ name: 'Darjeeling First Flush High Tea', qty: 2, price: 1200 }], total: 2400, status: 'Preparing', billedToRoom: false, createdAt: TODAY },
    { id: 'ORD-503', tenantId: 'tenant-jaipur', bookingId: 'BK-2026-1005', roomNumber: '404', guestName: 'Siddharth Verma', items: [{ name: 'Laal Maas Heritage', qty: 1, price: 1950 }, { name: 'Saffron Malai Ghevar', qty: 2, price: 950 }], total: 3850, status: 'Delivered', billedToRoom: true, createdAt: addDays(TODAY, -1) },
    { id: 'ORD-504', tenantId: 'tenant-jaipur', bookingId: 'BK-2026-1001', roomNumber: '303', guestName: 'Aarav Sharma', items: [{ name: 'Rajasthani Breakfast Thali', qty: 2, price: 1650 }], total: 3300, status: 'Pending', billedToRoom: false, createdAt: TODAY },
  ];

  const services = [
    { id: 'srv-jpr-1', tenantId: 'tenant-jaipur', name: 'Royal Ayurvedic Abhyanga (90 min)', category: 'Spa', price: 6500, available: true, description: 'Two-therapist synchronized warm herbal oil ritual.' },
    { id: 'srv-jpr-2', tenantId: 'tenant-jaipur', name: 'Vintage Rolls-Royce Airport Transfer', category: 'Airport Transfer', price: 5500, available: true, description: 'Chauffeur-driven heritage limousine from Jaipur Airport.' },
    { id: 'srv-jpr-3', tenantId: 'tenant-jaipur', name: 'Express Silk & Linen Laundry', category: 'Laundry', price: 1800, available: true, description: 'Same-day steam pressing and delicate garment care.' },
    { id: 'srv-jpr-4', tenantId: 'tenant-jaipur', name: 'Darbar Banquet Hall Privatization', category: 'Banquet Hall', price: 185000, available: true, description: 'Full-day heritage celebration venue for up to 160 guests.' },
    { id: 'srv-jpr-5', tenantId: 'tenant-jaipur', name: 'Private Historian Walk & High Tea', category: 'Events', price: 4200, available: true, description: 'Curated palace architecture tour followed by courtyard tea.' },
    { id: 'srv-jpr-6', tenantId: 'tenant-jaipur', name: 'Amber Fort Sunset Carriage Excursion', category: 'Events', price: 7800, available: true, description: 'Guided heritage trail with royal sundowner refreshments.' },
  ];

  const rateRules = [
    { id: 'rate-1', tenantId: 'tenant-jaipur', name: 'Winter Royal Season', type: 'Seasonal', categoryId: 'ALL', startDate: '2026-11-15', endDate: '2027-02-28', adjustmentType: 'Percentage', adjustmentValue: 10, active: true },
    { id: 'rate-2', tenantId: 'tenant-jaipur', name: 'Weekend Heritage Supplement', type: 'Weekend', categoryId: 'ALL', startDate: '', endDate: '', adjustmentType: 'Fixed', adjustmentValue: 2500, active: true },
    { id: 'rate-3', tenantId: 'tenant-jaipur', name: 'New Year Royal Gala Period', type: 'Holiday', categoryId: 'ALL', startDate: '2026-12-22', endDate: '2027-01-05', adjustmentType: 'Percentage', adjustmentValue: 20, active: true },
  ];

  const blockedDates = [
    { id: 'blk-1', tenantId: 'tenant-jaipur', roomId: 'room-jpr-403', startDate: TODAY, endDate: addDays(TODAY, 3), reason: 'Annual wood lacquer restoration' },
  ];

  const notifications = [
    { id: 'ntf-1', tenantId: 'tenant-jaipur', category: 'Booking', title: 'New Online Reservation BK-2026-1002', message: 'Meera Kapoor booked Premium Room arriving today.', read: false, createdAt: TODAY },
    { id: 'ntf-2', tenantId: 'tenant-jaipur', category: 'Front Desk', title: 'Today’s Departure: Room 102 & 404', message: '2 guest folios scheduled for check-out by 12:00 PM.', read: false, createdAt: TODAY },
    { id: 'ntf-3', tenantId: 'tenant-jaipur', category: 'Housekeeping', title: 'Room 402 Cleaning In Progress', message: 'Assigned to Dinesh Meena — expected ready in 35 mins.', read: true, createdAt: TODAY },
    { id: 'ntf-4', tenantId: 'tenant-jaipur', category: 'Booking', title: 'Pending Confirmation: BK-2026-1006 & BK-2026-1011', message: '2 reservations require confirmation from the reservations desk.', read: false, createdAt: TODAY },
    { id: 'ntf-5', tenantId: 'ALL', category: 'Platform', title: 'Winter Peak Season GST Compliance Update', message: 'All invoices automatically apply 18% GST for tariffs above ₹7,500/night.', read: false, createdAt: TODAY },
  ];

  const supportTickets = [
    { id: 'TKT-101', tenantId: 'tenant-jaipur', hotelName: 'Royal Palace Jaipur', subject: 'Custom Domain SSL Renewal Verification', priority: 'Normal', status: 'Resolved', updatedAt: addDays(TODAY, -2), message: 'Confirmed CNAME propagation for royalpalacejaipur.com.' },
    { id: 'TKT-102', tenantId: 'tenant-jaipur', hotelName: 'Royal Palace Jaipur', subject: 'POS Printer Bridge Firmware Sync', priority: 'High', status: 'Open', updatedAt: TODAY, message: 'Verifying kitchen KOT routing from Suvarna Mahal terminal.' },
  ];

  const auditLogs = [
    { id: 'AUD-1', actor: 'superadmin@hotelpro.demo', role: 'Super Admin', action: 'Verified Enterprise Renewal', target: 'Royal Palace Jaipur', timestamp: `${addDays(TODAY, -1)} 10:15` },
    { id: 'AUD-2', actor: 'admin@royalpalace.demo', role: 'Hotel Admin', action: 'Published Seasonal Rate Rule', target: 'Winter Royal Season (+10%)', timestamp: `${addDays(TODAY, -2)} 16:22` },
    { id: 'AUD-3', actor: 'admin@royalpalace.demo', role: 'Hotel Admin', action: 'Updated CMS Offer Banner', target: 'Royal Palace Jaipur', timestamp: `${TODAY} 09:05` },
  ];

  const platformUsers = [
    { id: 'usr-sa', name: 'Vikramaditya Sen', email: 'superadmin@hotelpro.demo', role: 'Super Admin', tenantId: 'ALL', active: true, lastLogin: TODAY },
    { id: 'usr-jpr', name: 'Maharajkumar Devraj Singh', email: 'admin@royalpalace.demo', role: 'Hotel Owner', tenantId: 'tenant-jaipur', active: true, lastLogin: TODAY },
    { id: 'usr-cust', name: 'Aarav Sharma', email: 'guest@demo.com', role: 'Customer', tenantId: 'ALL', active: true, lastLogin: TODAY },
  ];

  const reviews = [
    { id: 'rev-1', tenantId: 'tenant-jaipur', guestEmail: 'guest@demo.com', guestName: 'Aarav Sharma', rating: 5, title: 'Unforgettable Rajputana Craftsmanship', comment: 'Every corridor feels like a living museum, yet the butler service and courtyard dining are effortlessly warm.', date: addDays(TODAY, -18) },
    { id: 'rev-2', tenantId: 'tenant-jaipur', guestEmail: 'meera.kapoor@example.in', guestName: 'Meera Kapoor', rating: 5, title: 'Candlelit Evenings at Suvarna Mahal', comment: 'The Mughal garden colonnades at twilight and attentive staff made our anniversary truly timeless.', date: addDays(TODAY, -10) },
    { id: 'rev-3', tenantId: 'tenant-jaipur', guestEmail: 'siddharth.v@example.in', guestName: 'Siddharth Verma', rating: 5, title: 'Jaipur’s Finest Royal Sanctuary', comment: 'From the vintage Rolls-Royce arrival to the Kaya Kalp Ayurvedic ritual, every detail is thoughtfully orchestrated.', date: addDays(TODAY, -6) },
  ];

  const wishlist = ['tenant-jaipur'];

  const platformSettings = {
    brandName: 'WESTAYS Hospitality Cloud',
    supportEmail: 'enterprise@aureliacloud.demo',
    defaultCurrency: 'INR',
    defaultGstRate: 18,
    maintenanceMode: false,
    allowSelfOnboarding: true,
    sessionTimeoutMinutes: 60,
  };

  const galleryItems = HOTEL_GALLERY_DEFAULTS;

  return {
    version: 2,
    plans,
    hotels,
    roomCategories,
    rooms,
    guests,
    bookings,
    payments,
    subscriptionPayments,
    coupons,
    employees,
    housekeepingTasks,
    maintenanceRequests,
    lostAndFound,
    menuItems,
    restaurantOrders,
    services,
    rateRules,
    blockedDates,
    notifications,
    supportTickets,
    auditLogs,
    platformUsers,
    reviews,
    wishlist,
    platformSettings,
    galleryItems,
    newsletterSubscribers: ['concierge.circle@example.in'],
  };
}
