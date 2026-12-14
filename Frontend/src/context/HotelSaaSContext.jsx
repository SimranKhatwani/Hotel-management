/**
 * Shared Web Application State Provider (Customer Website + Tenant Admin Console).
 * Connects solely to backend REST APIs and scoped Socket.IO streams so MongoDB remains
 * the single source of truth across public, customer, and admin portals.
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ADMIN_BRANCH_KEY,
  ADMIN_TENANT_KEY,
  ADMIN_TOKEN_KEY,
  CUSTOMER_TOKEN_KEY,
  adminClient,
  customerClient,
  extractErrorMessage,
  getStorageItem,
  setLocalValue,
  setStorageToken,
} from '../services/apiClients';
import { adminApi, authApi, customerApi, publicApi } from '../services/hotelBackendApi';
import { createRealtimeSocket } from '../services/socketClient';
import {
  BOOKING_STATUS_TO_API,
  HOUSEKEEPING_TO_API,
  ID_TYPE_TO_API,
  MAINTENANCE_STATUS_TO_API,
  PAYMENT_METHOD_TO_API,
  ROOM_STATUS_TO_API,
  SERVICE_ORDER_STATUS_TO_API,
  SOURCE_TO_API,
  mapBooking,
  mapCoupon,
  mapGuest,
  mapHousekeepingTask,
  mapMaintenanceRequest,
  mapNotification,
  mapPayment,
  mapPlan,
  mapPropertyToHotel,
  mapRateRule,
  mapRoom,
  mapRoomCategory,
  mapService,
  mapServiceOrder,
  mapStaffMember,
} from '../services/mappers';
import { TODAY, addDays } from '../utils/hotelLogic';
import { HOTEL_GALLERY_DEFAULTS } from '../data/assets';

const HotelSaaSContext = createContext(null);

function fallbackForUnavailableEndpoint(fallback) {
  return (error) => {
    if ([403, 404].includes(error?.response?.status)) {
      return fallback;
    }
    throw error;
  };
}

export function HotelSaaSProvider({ children }) {
  const [state, setState] = useState({
    hotels: [],
    branches: [],
    plans: [],
    subscriptions: [],
    roomCategories: [],
    rooms: [],
    rateRules: [],
    coupons: [],
    bookings: [],
    guests: [],
    payments: [],
    invoices: [],
    folios: [],
    housekeepingTasks: [],
    maintenanceRequests: [],
    blockedDates: [],
    employees: [],
    roles: [],
    services: [],
    menuItems: [],
    restaurantOrders: [],
    tableReservations: [],
    customerTableReservations: [],
    notifications: [],
    customerNotifications: [],
    reviews: [],
    galleryItems: HOTEL_GALLERY_DEFAULTS,
    platformSettings: {
      brandName: 'WESTAYS Hospitality Cloud',
      supportEmail: 'concierge@grandheritage.com',
      defaultCurrency: 'INR',
      defaultGstRate: 12,
    },
    loadingPublic: true,
    loadingCustomer: Boolean(getStorageItem(CUSTOMER_TOKEN_KEY)),
    loadingAdmin: Boolean(getStorageItem(ADMIN_TOKEN_KEY)),
  });

  const [auth, setAuth] = useState({
    customerUser: null,
    adminUser: null,
    superAdminUser: null,
  });

  const [toasts, setToasts] = useState([]);
  const [bookingDraft, setBookingDraft] = useState({
    hotelId: '',
    categoryId: '',
    checkIn: addDays(TODAY, 1),
    checkOut: addDays(TODAY, 3),
    adults: 2,
    children: 0,
    roomCount: 1,
    mealPlanId: 'ep',
  });

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => dismissToast(id), 4000);
    },
    [dismissToast]
  );

  // ==================== PUBLIC HYDRATION ====================
  const loadPublicCatalog = useCallback(async () => {
    setState((prev) => ({ ...prev, loadingPublic: true }));
    try {
      const res = await publicApi.getHotels({ limit: 50 });
      const rawHotels = res?.hotels || [];

      const [catsPerHotel, servicesPerHotel] = await Promise.all([
        Promise.all(
          rawHotels.map((h) =>
            publicApi
              .getRoomCategories(h._id)
              .then((r) => ({ propertyId: h._id, categories: r?.categories || [] }))
              .catch(fallbackForUnavailableEndpoint({ propertyId: h._id, categories: [] }))
          )
        ),
        Promise.all(
          rawHotels.map((h) =>
            publicApi
              .getServices(h._id)
              .then((r) => ({ propertyId: h._id, services: r?.services || [] }))
              .catch(fallbackForUnavailableEndpoint({ propertyId: h._id, services: [] }))
          )
        ),
      ]);

      const publicCats = catsPerHotel.flatMap((entry) =>
        entry.categories.map((c) => mapRoomCategory(c, entry.propertyId))
      );
      const publicServices = servicesPerHotel.flatMap((entry) =>
        entry.services.map((s) => mapService(s, entry.propertyId))
      );

      const minPriceByProp = new Map();
      for (const cat of publicCats) {
        const current = minPriceByProp.get(cat.propertyId);
        if (current === undefined || cat.basePrice < current) {
          minPriceByProp.set(cat.propertyId, cat.basePrice);
        }
      }

      const mappedHotels = rawHotels.map((h) => {
        const mapped = mapPropertyToHotel(h);
        if (minPriceByProp.has(h._id)) {
          mapped.startingPrice = minPriceByProp.get(h._id);
        }
        return mapped;
      });

      setState((prev) => {
        // If admin session already loaded detailed hotels/categories, merge without wiping private fields
        const hasAdminSession = Boolean(getStorageItem(ADMIN_TOKEN_KEY));
        return {
          ...prev,
          hotels: hasAdminSession && prev.hotels.length > 0 ? prev.hotels : mappedHotels,
          roomCategories:
            hasAdminSession && prev.roomCategories.length > 0 ? prev.roomCategories : publicCats,
          services: hasAdminSession && prev.services.length > 0 ? prev.services : publicServices,
          loadingPublic: false,
        };
      });

      setBookingDraft((prev) => ({
        ...prev,
        hotelId: prev.hotelId || mappedHotels[0]?.id || '',
        categoryId:
          prev.categoryId ||
          publicCats.find((c) => c.propertyId === (prev.hotelId || mappedHotels[0]?.id))?.id ||
          publicCats[0]?.id ||
          '',
      }));
    } catch (error) {
      showToast(extractErrorMessage(error, 'Could not load the hotel catalog.'), 'error');
      setState((prev) => ({ ...prev, loadingPublic: false }));
    }
  }, [showToast]);

  const loadPublicHotelBySlug = useCallback(async (slug) => {
    const response = await publicApi.getHotelBySlug(slug);
    const hotel = mapPropertyToHotel(response?.hotel);
    if (!hotel) {
      throw new Error('The public hotel response did not include a hotel.');
    }

    const [categoryResponse, serviceResponse] = await Promise.all([
      publicApi
        .getRoomCategories(hotel.id)
        .catch(fallbackForUnavailableEndpoint({ categories: [] })),
      publicApi
        .getServices(hotel.id)
        .catch(fallbackForUnavailableEndpoint({ services: [] })),
    ]);
    const roomCategories = (categoryResponse?.categories || []).map((category) =>
      mapRoomCategory(category, hotel.id)
    );
    const services = (serviceResponse?.services || []).map((service) =>
      mapService(service, hotel.id)
    );

    setState((prev) => {
      return {
        ...prev,
        hotels: prev.hotels.some((item) => item.id === hotel.id)
          ? prev.hotels
          : [...prev.hotels, hotel],
        roomCategories: [
          ...prev.roomCategories.filter((category) => category.tenantId !== hotel.id),
          ...roomCategories,
        ],
        services: [
          ...prev.services.filter((service) => service.tenantId !== hotel.id),
          ...services,
        ],
      };
    });

    return hotel;
  }, []);

  // ==================== CUSTOMER HYDRATION ====================
  const loadCustomerData = useCallback(async () => {
    const token = getStorageItem(CUSTOMER_TOKEN_KEY);
    if (!token) {
      setAuth((prev) => ({ ...prev, customerUser: null }));
      setState((prev) => ({ ...prev, loadingCustomer: false }));
      return null;
    }

    setState((prev) => ({ ...prev, loadingCustomer: true }));
    try {
      const me = await authApi.getMeWithClient(customerClient);
      if (me?.user?.accountType !== 'CUSTOMER') {
        setStorageToken(CUSTOMER_TOKEN_KEY, null);
        setAuth((prev) => ({ ...prev, customerUser: null }));
        setState((prev) => ({ ...prev, loadingCustomer: false }));
        return null;
      }

      const [bookingsRes, customerNotifsRes, customerTablesRes] = await Promise.all([
        customerApi.getBookings({ limit: 100 }),
        customerApi
          .getNotifications({ limit: 100 })
          .catch(fallbackForUnavailableEndpoint({ notifications: [] })),
        customerApi
          .getTableReservations({ limit: 100 })
          .catch(fallbackForUnavailableEndpoint({ reservations: [] })),
      ]);
      const rawBookings = bookingsRes?.bookings || [];

      const detailedBookings = await Promise.all(
        rawBookings.map((b) =>
          customerApi
            .getBooking(b._id)
            .then((d) => ({
              booking: d?.booking || b,
              rooms: d?.rooms || [],
            }))
            .catch(fallbackForUnavailableEndpoint({ booking: b, rooms: [] }))
        )
      );

      const paymentsNested = await Promise.all(
        rawBookings.map((b) =>
          customerApi
            .getBookingPayments(b._id)
            .then((p) => p?.payments || [])
            .catch(fallbackForUnavailableEndpoint([]))
        )
      );
      const allCustPayments = paymentsNested.flat();
      const mappedBookings = detailedBookings.map(({ booking, rooms }) =>
        mapBooking(booking, { rooms, payments: allCustPayments })
      );
      const custBookingsById = Object.fromEntries(mappedBookings.map((b) => [b.id, b]));
      const mappedPayments = allCustPayments.map((p) => mapPayment(p, null, custBookingsById));

      const userObj = {
        id: me.user._id,
        name: me.user.name,
        email: me.user.email,
        phone: me.user.phone || '',
        city: '',
        vip: false,
        accountType: me.user.accountType,
      };

      const mappedCustomerNotifs = (customerNotifsRes?.notifications || []).map((n) =>
        mapNotification(n)
      );
      const customerTables = customerTablesRes?.reservations || [];

      setAuth((prev) => ({ ...prev, customerUser: userObj }));
      setState((prev) => {
        const hasAdminSession = Boolean(getStorageItem(ADMIN_TOKEN_KEY));
        return {
          ...prev,
          bookings: hasAdminSession && prev.bookings.length > 0 ? prev.bookings : mappedBookings,
          payments: hasAdminSession && prev.payments.length > 0 ? prev.payments : mappedPayments,
          customerNotifications: mappedCustomerNotifs,
          customerTableReservations: customerTables,
          loadingCustomer: false,
        };
      });
      return userObj;
    } catch (error) {
      if ([401, 403].includes(error?.response?.status)) {
        setStorageToken(CUSTOMER_TOKEN_KEY, null);
        setAuth((prev) => ({ ...prev, customerUser: null }));
      } else {
        showToast(extractErrorMessage(error, 'Could not load your account.'), 'error');
      }
      setState((prev) => ({ ...prev, loadingCustomer: false }));
      return null;
    }
  }, [showToast]);

  // ==================== ADMIN HYDRATION ====================
  const loadAdminWorkspace = useCallback(async (overrideTenantId = null, overrideBranchId = null) => {
    const token = getStorageItem(ADMIN_TOKEN_KEY);
    if (!token) {
      setAuth((prev) => ({ ...prev, adminUser: null }));
      setState((prev) => ({ ...prev, loadingAdmin: false }));
      return null;
    }

    setState((prev) => ({
      ...prev,
      loadingAdmin: !prev.branches?.length,
    }));
    try {
      const me = await authApi.getMeWithClient(adminClient);
      if (me?.user?.accountType !== 'TENANT_USER') {
        setStorageToken(ADMIN_TOKEN_KEY, null);
        setLocalValue(ADMIN_TENANT_KEY, null);
        setLocalValue(ADMIN_BRANCH_KEY, null);
        setAuth((prev) => ({ ...prev, adminUser: null }));
        setState((prev) => ({ ...prev, loadingAdmin: false }));
        return null;
      }

      const memberships = me.memberships || [];
      const storedTenantId = overrideTenantId || getStorageItem(ADMIN_TENANT_KEY);
      const activeMembership =
        memberships.find((m) => m.tenant?._id === storedTenantId) || memberships[0];

      if (!activeMembership?.tenant?._id) {
        throw new Error('No active tenant membership found.');
      }

      const realTenantId = activeMembership.tenant._id;
      setLocalValue(ADMIN_TENANT_KEY, realTenantId);

      // Fetch branches & subscriptions first so we know active branch
      const [branchesRes, profilesRes, subsRes, plansRes, rolesRes] = await Promise.all([
        adminApi.getBranches().catch(fallbackForUnavailableEndpoint({ branches: [] })),
        adminApi.getHotelProfiles().catch(fallbackForUnavailableEndpoint({ profiles: [] })),
        adminApi.getSubscriptions().catch(fallbackForUnavailableEndpoint({ subscriptions: [] })),
        adminApi.getPlans().catch(fallbackForUnavailableEndpoint({ plans: [] })),
        adminApi.getRoles().catch(fallbackForUnavailableEndpoint({ roles: [] })),
      ]);

      const rawBranches = branchesRes?.branches || profilesRes?.profiles || [];
      const storedBranchId = overrideBranchId || getStorageItem(ADMIN_BRANCH_KEY);
      const activeBranch =
        rawBranches.find((b) => b._id === storedBranchId) || rawBranches[0] || null;
      const activeBranchId = activeBranch?._id || null;
      if (activeBranchId) {
        setLocalValue(ADMIN_BRANCH_KEY, activeBranchId);
      }

      const rawSubs = subsRes?.subscriptions || [];
      const activeSub =
        rawSubs.find((s) => s.status === 'ACTIVE' || s.status === 'TRIAL') || rawSubs[0] || null;
      const mappedPlans = (plansRes?.plans || []).map(mapPlan);
      if (activeSub?.planId && typeof activeSub.planId === 'object') {
        const subPlanMapped = mapPlan(activeSub.planId);
        if (subPlanMapped && !mappedPlans.some((p) => p.id === subPlanMapped.id)) {
          mappedPlans.unshift(subPlanMapped);
        }
      }

      const hotelProfiles = (profilesRes?.profiles?.length ? profilesRes.profiles : rawBranches).map((p) =>
        mapPropertyToHotel(p, activeSub, activeMembership.tenant)
      );

      // Parallel fetch operational collections (catch individual permission-gated endpoints cleanly)
      const [
        catsRes,
        roomsRes,
        ratesRes,
        couponsRes,
        bookingsRes,
        guestsRes,
        paymentsRes,
        invoicesRes,
        foliosRes,
        hkRes,
        maintRes,
        staffRes,
        servicesRes,
        ordersRes,
        tableReservationsRes,
        notifsRes,
      ] = await Promise.all([
        adminApi.getRoomCategories().catch(fallbackForUnavailableEndpoint({ categories: [] })),
        adminApi.getRooms().catch(fallbackForUnavailableEndpoint({ rooms: [] })),
        adminApi.getRates().catch(fallbackForUnavailableEndpoint({ rates: [] })),
        adminApi.getCoupons().catch(fallbackForUnavailableEndpoint({ coupons: [] })),
        adminApi.getBookings().catch(fallbackForUnavailableEndpoint({ bookings: [] })),
        adminApi.getGuests().catch(fallbackForUnavailableEndpoint({ guests: [] })),
        adminApi.getPayments().catch(fallbackForUnavailableEndpoint({ payments: [] })),
        adminApi.getInvoices().catch(fallbackForUnavailableEndpoint({ invoices: [] })),
        adminApi.getFolios().catch(fallbackForUnavailableEndpoint({ folios: [] })),
        adminApi.getHousekeepingTasks().catch(fallbackForUnavailableEndpoint({ tasks: [] })),
        adminApi.getMaintenanceRequests().catch(fallbackForUnavailableEndpoint({ requests: [] })),
        adminApi.getStaff().catch(fallbackForUnavailableEndpoint({ staff: [] })),
        adminApi.getServices().catch(fallbackForUnavailableEndpoint({ services: [] })),
        adminApi.getServiceOrders().catch(fallbackForUnavailableEndpoint({ orders: [] })),
        adminApi.getTableReservations().catch(fallbackForUnavailableEndpoint({ reservations: [] })),
        adminApi.getNotifications().catch(fallbackForUnavailableEndpoint({ notifications: [] })),
      ]);

      const mappedCategories = (catsRes?.categories || []).map((c) =>
        mapRoomCategory(c, activeBranchId)
      );
      const categoriesById = Object.fromEntries(mappedCategories.map((c) => [c.id, c]));
      const mappedRooms = (roomsRes?.rooms || []).map((r) => mapRoom(r, activeBranchId));
      const mappedRates = (ratesRes?.rates || []).map((r) => mapRateRule(r, activeBranchId));
      const mappedCoupons = (couponsRes?.coupons || []).map((c) => mapCoupon(c, activeBranchId));
      const rawPayments = paymentsRes?.payments || [];

      // Hydrate booking room allocations (use batch-attached assignedRooms when available)
      const rawBookings = bookingsRes?.bookings || [];
      const detailedBookings = await Promise.all(
        rawBookings.slice(0, 60).map((b) =>
          Array.isArray(b.assignedRooms)
            ? Promise.resolve({ booking: b, rooms: b.assignedRooms })
            : adminApi
                .getBooking(b._id)
                .then((d) => ({ booking: d?.booking || b, rooms: d?.rooms || [] }))
                .catch(fallbackForUnavailableEndpoint({ booking: b, rooms: [] }))
        )
      );
      const mappedBookings = detailedBookings.map(({ booking, rooms }) =>
        mapBooking(booking, {
          rooms,
          payments: rawPayments,
          folios: foliosRes?.folios || [],
          categoriesById,
          fallbackPropertyId: activeBranchId,
        })
      );
      const bookingsById = Object.fromEntries(mappedBookings.map((b) => [b.id, b]));
      const mappedPayments = rawPayments.map((p) => mapPayment(p, activeBranchId, bookingsById));

      const mappedGuests = (guestsRes?.guests || []).map((g) => mapGuest(g, activeBranchId));
      const mappedStaff = (staffRes?.staff || []).map((s) => mapStaffMember(s, activeBranchId));
      const staffMap = Object.fromEntries(mappedStaff.map((s) => [s.membershipId, s]));

      const mappedHk = (hkRes?.tasks || []).map((t) =>
        mapHousekeepingTask(t, staffMap, activeBranchId)
      );
      const mappedMaint = (maintRes?.maintenanceRequests || maintRes?.requests || []).map((m) =>
        mapMaintenanceRequest(m, activeBranchId)
      );
      const mappedServices = (servicesRes?.services || []).map((s) =>
        mapService(s, activeBranchId)
      );
      const mappedMenuItems = mappedServices
        .filter((s) => s.chargeType === 'DINING' || s.chargeType === 'SERVICE')
        .map((s) => ({
          id: s.id,
          tenantId: s.tenantId,
          name: s.name,
          category: s.chargeType === 'DINING' ? 'Royal Dining' : 'In-Room Service',
          price: s.price,
          veg: true,
          available: s.available,
        }));
      const mappedOrders = (ordersRes?.orders || []).map((o) =>
        mapServiceOrder(o, bookingsById, activeBranchId)
      );
      const mappedNotifs = (notifsRes?.notifications || []).map((n) =>
        mapNotification(n, activeBranchId)
      );

      // Update startingPrice on hotels from mapped categories
      const enrichedHotels = hotelProfiles.map((h) => {
        const cats = mappedCategories.filter((c) => c.propertyId === h.id);
        const minPrice = cats.length ? Math.min(...cats.map((c) => c.basePrice)) : h.startingPrice;
        return { ...h, startingPrice: minPrice };
      });

      const adminUser = {
        id: me.user._id,
        name: me.user.name,
        email: me.user.email,
        phone: me.user.phone || '',
        role: activeMembership.role?.name || activeMembership.role?.code || 'Hotel Admin',
        roleCode: activeMembership.role?.code || 'TENANT_OWNER',
        tenantId: activeBranchId || realTenantId,
        realTenantId,
        branchId: activeBranchId,
        hotelName: activeBranch?.hotelName || activeBranch?.name || activeMembership.tenant.name,
        memberships,
        permissions: activeMembership.permissions || [],
        allowedModules:
          Array.isArray(activeMembership.allowedModules) ? activeMembership.allowedModules : null,
      };

      setAuth((prev) => ({ ...prev, adminUser }));
      setState((prev) => ({
        ...prev,
        hotels: enrichedHotels.length ? enrichedHotels : prev.hotels,
        branches: rawBranches,
        plans: mappedPlans,
        subscriptions: rawSubs,
        roomCategories: mappedCategories,
        rooms: mappedRooms,
        rateRules: mappedRates,
        coupons: mappedCoupons,
        bookings: mappedBookings,
        guests: mappedGuests,
        payments: mappedPayments,
        invoices: invoicesRes?.invoices || [],
        folios: foliosRes?.folios || [],
        housekeepingTasks: mappedHk,
        maintenanceRequests: mappedMaint,
        employees: mappedStaff,
        roles: rolesRes?.roles || [],
        services: mappedServices,
        menuItems: mappedMenuItems,
        restaurantOrders: mappedOrders,
        tableReservations: tableReservationsRes?.reservations || [],
        notifications: mappedNotifs,
        loadingAdmin: false,
      }));
      return adminUser;
    } catch (error) {
      if ([401, 403].includes(error?.response?.status)) {
        setStorageToken(ADMIN_TOKEN_KEY, null);
        setLocalValue(ADMIN_TENANT_KEY, null);
        setLocalValue(ADMIN_BRANCH_KEY, null);
        setAuth((prev) => ({ ...prev, adminUser: null }));
      } else {
        showToast(extractErrorMessage(error, 'Could not load your hotel workspace.'), 'error');
      }
      setState((prev) => ({ ...prev, loadingAdmin: false }));
      return null;
    }
  }, [showToast]);

  useEffect(() => {
    try {
      window.localStorage.removeItem(ADMIN_TOKEN_KEY);
      window.localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
    loadPublicCatalog();
    loadCustomerData();
    loadAdminWorkspace();
  }, [loadPublicCatalog, loadCustomerData, loadAdminWorkspace]);

  // Real-time Socket.IO stream for authenticated customer portal
  useEffect(() => {
    const token = getStorageItem(CUSTOMER_TOKEN_KEY);
    if (!auth.customerUser?.id || !token) return undefined;
    const socket = createRealtimeSocket({ token });
    if (!socket) return undefined;

    socket.on('notification:new', ({ notification }) => {
      if (!notification) return;
      const mapped = mapNotification(notification);
      setState((prev) => {
        if (prev.customerNotifications.some((item) => item.id === mapped.id)) return prev;
        return {
          ...prev,
          customerNotifications: [mapped, ...prev.customerNotifications],
        };
      });
      showToast(`${mapped.title}: ${mapped.message}`, 'info');
    });

    socket.on('booking:updated', () => {
      loadCustomerData();
      loadPublicCatalog();
    });

    socket.on('payment:updated', () => {
      loadCustomerData();
    });

    socket.on('folio:updated', () => {
      loadCustomerData();
    });

    socket.on('website-content:updated', () => {
      loadPublicCatalog();
    });

    socket.on('menu:updated', () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dining-sync', { detail: { type: 'menu' } }));
      }
    });

    socket.on('dining-order:updated', () => {
      loadCustomerData();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dining-sync', { detail: { type: 'order' } }));
      }
    });

    socket.on('table-reservation:updated', ({ reservation }) => {
      if (reservation?._id) {
        setState((prev) => {
          const exists = prev.customerTableReservations.some((item) => item._id === reservation._id);
          return {
            ...prev,
            customerTableReservations: exists
              ? prev.customerTableReservations.map((item) =>
                  item._id === reservation._id ? { ...item, ...reservation } : item
                )
              : [reservation, ...prev.customerTableReservations],
          };
        });
      }
      loadCustomerData();
    });

    let fallbackTimer = null;
    socket.on('connect', () => {
      if (fallbackTimer) {
        clearInterval(fallbackTimer);
        fallbackTimer = null;
      }
    });
    socket.on('disconnect', () => {
      if (!fallbackTimer) {
        fallbackTimer = setInterval(() => {
          if (typeof document === 'undefined' || document.visibilityState === 'visible') {
            loadCustomerData();
          }
        }, 45000);
      }
    });
    socket.on('reconnect', () => {
      loadCustomerData();
      loadPublicCatalog();
    });

    return () => {
      if (fallbackTimer) clearInterval(fallbackTimer);
      socket.disconnect();
    };
  }, [auth.customerUser?.id, loadCustomerData, loadPublicCatalog, showToast]);

  // Real-time Socket.IO stream for authenticated Hotel Admin console
  useEffect(() => {
    const token = getStorageItem(ADMIN_TOKEN_KEY);
    if (!auth.adminUser?.id || !token) return undefined;
    const socket = createRealtimeSocket({
      token,
      tenantId: auth.adminUser?.realTenantId || null,
    });
    if (!socket) return undefined;

    socket.on('notification:new', ({ notification }) => {
      if (!notification) return;
      const mapped = mapNotification(notification, auth.adminUser?.branchId);
      setState((prev) => {
        if (prev.notifications.some((item) => item.id === mapped.id)) return prev;
        return {
          ...prev,
          notifications: [mapped, ...prev.notifications],
        };
      });
      showToast(mapped.title || 'New hotel notification', 'info');
    });

    socket.on('table-reservation:new', () => {
      loadAdminWorkspace();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dining-sync', { detail: { type: 'reservation' } }));
      }
    });

    socket.on('table-reservation:updated', () => {
      loadAdminWorkspace();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dining-sync', { detail: { type: 'reservation' } }));
      }
    });

    socket.on('menu:updated', () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dining-sync', { detail: { type: 'menu' } }));
      }
    });

    socket.on('dining-order:updated', () => {
      loadAdminWorkspace();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dining-sync', { detail: { type: 'order' } }));
      }
    });

    const syncAdminWorkspace = () => loadAdminWorkspace();
    socket.on('booking:updated', syncAdminWorkspace);
    socket.on('room:updated', () => {
      syncAdminWorkspace();
      loadPublicCatalog();
    });
    socket.on('housekeeping:updated', syncAdminWorkspace);
    socket.on('maintenance:updated', syncAdminWorkspace);
    socket.on('payment:updated', syncAdminWorkspace);
    socket.on('folio:updated', syncAdminWorkspace);
    socket.on('website-content:updated', () => {
      syncAdminWorkspace();
      loadPublicCatalog();
    });

    let adminFallbackTimer = null;
    socket.on('connect', () => {
      if (adminFallbackTimer) {
        clearInterval(adminFallbackTimer);
        adminFallbackTimer = null;
      }
    });
    socket.on('disconnect', () => {
      if (!adminFallbackTimer) {
        adminFallbackTimer = setInterval(() => {
          if (typeof document === 'undefined' || document.visibilityState === 'visible') {
            syncAdminWorkspace();
          }
        }, 45000);
      }
    });
    socket.on('reconnect', () => {
      syncAdminWorkspace();
      loadPublicCatalog();
    });

    return () => {
      if (adminFallbackTimer) clearInterval(adminFallbackTimer);
      socket.disconnect();
    };
  }, [auth.adminUser?.id, auth.adminUser?.realTenantId, auth.adminUser?.branchId, loadAdminWorkspace, loadPublicCatalog, showToast]);

  // ==================== PLAN & FEATURE HELPERS ====================
  const getTenantPlan = useCallback(
    (hotelId) => {
      const hotel = state.hotels.find((h) => h.id === hotelId) || state.hotels[0];
      if (!hotel) return null;
      return state.plans.find((p) => p.id === hotel.planId) || state.plans[0] || null;
    },
    [state.hotels, state.plans]
  );

  const hasPlanFeature = useCallback(
    (hotelId, featureKey) => {
      const plan = getTenantPlan(hotelId);
      if (!plan) return true;
      return Boolean(plan.features?.[featureKey]);
    },
    [getTenantPlan]
  );

  // ==================== CUSTOMER AUTH ====================
  const loginCustomer = async (email, password) => {
    try {
      const data = await authApi.loginWithClient(customerClient, { email, password });
      if (data?.user?.accountType !== 'CUSTOMER') {
        try {
          await authApi.logoutWithClient(customerClient);
        } catch {
          // ignore
        }
        const msg = 'This account is not a Customer account.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      setStorageToken(CUSTOMER_TOKEN_KEY, data.accessToken, false);
      const userObj = await loadCustomerData();
      showToast(`Welcome back, ${data.user.name}.`);
      return { ok: true, user: userObj || data.user };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Invalid email or password.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const signupCustomer = async ({ name, email, password, phone, propertyId }) => {
    try {
      await authApi.registerCustomer({
        name,
        email,
        password,
        phone,
        ...(propertyId ? { propertyId } : {}),
      });
      const loginRes = await loginCustomer(email, password);
      if (loginRes.ok) {
        if (getStorageItem(ADMIN_TOKEN_KEY)) {
          loadAdminWorkspace();
        }
        showToast('Account created and signed in.');
      }
      return loginRes;
    } catch (err) {
      const msg = extractErrorMessage(err, 'Registration failed.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateCustomerProfile = async (updates) => {
    try {
      const res = await customerApi.updateProfile({
        name: updates.name,
        phone: updates.phone || null,
      });
      setAuth((prev) => ({
        ...prev,
        customerUser: prev.customerUser ? { ...prev.customerUser, ...res.user } : null,
      }));
      showToast('Profile details saved.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update profile.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const logoutCustomer = async () => {
    try {
      await authApi.logoutWithClient(customerClient);
    } catch {
      // ignore
    } finally {
      setStorageToken(CUSTOMER_TOKEN_KEY, null);
      setAuth((prev) => ({ ...prev, customerUser: null }));
      setState((prev) => ({
        ...prev,
        customerNotifications: [],
        customerTableReservations: [],
      }));
      showToast('Signed out of customer account.', 'info');
    }
  };

  // ==================== HOTEL ADMIN AUTH ====================
  const loginHotelAdmin = async ({ email, password }) => {
    try {
      const data = await authApi.loginWithClient(adminClient, { email, password });
      if (data?.user?.accountType !== 'TENANT_USER') {
        try {
          await authApi.logoutWithClient(adminClient);
        } catch {
          // ignore
        }
        const msg = 'Access denied: Tenant staff/owner credentials are required.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const firstMembership = data.memberships?.[0];
      if (!firstMembership?.tenant?._id) {
        const msg = 'No active hotel tenant membership found for this account.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const branchId = firstMembership.assignedBranches?.[0]?.branch?._id || null;
      setStorageToken(ADMIN_TOKEN_KEY, data.accessToken, false);
      setLocalValue(ADMIN_TENANT_KEY, firstMembership.tenant._id);
      if (branchId) {
        setLocalValue(ADMIN_BRANCH_KEY, branchId);
      }

      const initialAdminUser = {
        id: data.user._id,
        name: data.user.name,
        email: data.user.email,
        phone: data.user.phone || '',
        role: firstMembership.role?.name || firstMembership.role?.code || 'Hotel Admin',
        roleCode: firstMembership.role?.code || 'TENANT_OWNER',
        tenantId: branchId || firstMembership.tenant._id,
        realTenantId: firstMembership.tenant._id,
        branchId,
        hotelName: firstMembership.assignedBranches?.[0]?.branch?.name || firstMembership.tenant.name,
        memberships: data.memberships,
        permissions: firstMembership.permissions || [],
        allowedModules:
          Array.isArray(firstMembership.allowedModules) ? firstMembership.allowedModules : null,
      };
      setAuth((prev) => ({ ...prev, adminUser: initialAdminUser }));

      // Hydrate full branch workspace without blocking sign-in navigation
      loadAdminWorkspace(firstMembership.tenant._id, branchId);
      showToast(`Signed in to ${initialAdminUser.hotelName}`);
      return { ok: true, adminUser: initialAdminUser };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Invalid email or password.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const switchAdminBranch = async (branchId) => {
    setLocalValue(ADMIN_BRANCH_KEY, branchId);
    await loadAdminWorkspace(getStorageItem(ADMIN_TENANT_KEY), branchId);
    showToast('Switched active branch.');
  };

  const clearAdminTabSession = useCallback(() => {
    setStorageToken(ADMIN_TOKEN_KEY, null);
    setLocalValue(ADMIN_TENANT_KEY, null);
    setLocalValue(ADMIN_BRANCH_KEY, null);
    setAuth((prev) => (prev.adminUser ? { ...prev, adminUser: null } : prev));
  }, []);

  const logoutHotelAdmin = async () => {
    clearAdminTabSession();
    try {
      await authApi.logoutWithClient(adminClient);
    } catch {
      // ignore
    } finally {
      showToast('Signed out of Hotel Admin.', 'info');
    }
  };

  // ==================== BOOKINGS (CUSTOMER & ADMIN) ====================
  const createBooking = async (payload) => {
    const isAdminFlow = payload.source && payload.source !== 'Website';
    try {
      let res;
      if (!isAdminFlow && auth.customerUser) {
        res = await customerApi.createBooking({
          propertyId: payload.tenantId,
          categoryId: payload.categoryId,
          numberOfRooms: Number(payload.roomCount || 1),
          checkIn: payload.checkIn,
          checkOut: payload.checkOut,
          adults: Number(payload.adults || 1),
          children: Number(payload.children || 0),
          mealPlan: payload.mealPlanId === 'cp' ? 'BREAKFAST_INCLUDED' : 'ROOM_ONLY',
          couponCode: payload.couponCode || undefined,
          specialRequests: payload.guestDetails?.specialRequests || payload.notes || '',
          guest: {
            name: payload.guestDetails?.name,
            email: payload.guestDetails?.email,
            phone: payload.guestDetails?.phone,
            idType: ID_TYPE_TO_API[payload.guestDetails?.idType] || 'PASSPORT',
            idNumber: payload.guestDetails?.idNumber || '',
          },
        });

        // Optionally record immediate payment in isolated try/catch so payment failures don't mask confirmed booking
        if (res?.booking?._id && payload.paymentMethod) {
          try {
            const method = PAYMENT_METHOD_TO_API[payload.paymentMethod] || 'PAY_AT_HOTEL';
            await customerApi.recordPayment({
              bookingId: res.booking._id,
              amount: Number(res.booking.totalAmount),
              method,
              paymentType: 'FULL',
            });
          } catch (payErr) {
            showToast(
              extractErrorMessage(
                payErr,
                'Reservation confirmed! Payment stays Pending for settlement at hotel.'
              ),
              'info'
            );
          }
        }
        loadCustomerData().catch(() => {});
      } else if (!isAdminFlow) {
        res = await publicApi.createGuestBooking(payload.tenantId, {
          categoryId: payload.categoryId,
          numberOfRooms: Number(payload.roomCount || 1),
          checkIn: payload.checkIn,
          checkOut: payload.checkOut,
          adults: Number(payload.adults || 1),
          children: Number(payload.children || 0),
          mealPlan: payload.mealPlanId === 'cp' ? 'BREAKFAST_INCLUDED' : 'ROOM_ONLY',
          couponCode: payload.couponCode || undefined,
          specialRequests: payload.guestDetails?.specialRequests || payload.notes || '',
          guest: {
            name: payload.guestDetails?.name,
            email: payload.guestDetails?.email || undefined,
            phone: payload.guestDetails?.phone,
            idType: ID_TYPE_TO_API[payload.guestDetails?.idType] || 'PASSPORT',
            idNumber: payload.guestDetails?.idNumber || '',
          },
        });
        const guestMapped = mapBooking(res.booking, {
          rooms: res.bookingRooms || [],
          categoriesById: Object.fromEntries(state.roomCategories.map((c) => [c.id, c])),
          fallbackPropertyId: payload.tenantId,
        });
        if (guestMapped) {
          guestMapped.mealPlanName =
            payload.mealPlanId === 'cp'
              ? 'Continental Plan (Breakfast)'
              : payload.mealPlanId === 'map'
              ? 'Modified American Plan'
              : 'Room Only';
          guestMapped.guestName = payload.guestDetails?.name || guestMapped.guestName;
          guestMapped.guestEmail = payload.guestDetails?.email || guestMapped.guestEmail;
          guestMapped.guestPhone = payload.guestDetails?.phone || guestMapped.guestPhone;
          setState((prev) => ({
            ...prev,
            bookings: [guestMapped, ...prev.bookings.filter((b) => b.id !== guestMapped.id)],
          }));
        }
        showToast(`Booking ${res.booking?.bookingNumber || guestMapped?.id} created.`);
        return { ok: true, booking: guestMapped };
      } else {
        const body = {
          checkIn: payload.checkIn,
          checkOut: payload.checkOut,
          adults: Number(payload.adults || 1),
          children: Number(payload.children || 0),
          source: SOURCE_TO_API[payload.source] || 'WALK_IN',
          ...(payload.statusOverride
            ? { bookingStatus: BOOKING_STATUS_TO_API[payload.statusOverride] || 'CONFIRMED' }
            : {}),
          couponCode: payload.couponCode || undefined,
          specialRequests: payload.guestDetails?.specialRequests || payload.notes || '',
          guest: {
            name: payload.guestDetails?.name,
            email: payload.guestDetails?.email || undefined,
            phone: payload.guestDetails?.phone,
            idType: ID_TYPE_TO_API[payload.guestDetails?.idType] || 'PASSPORT',
            idNumber: payload.guestDetails?.idNumber || '',
          },
        };
        if (payload.assignedRoomIds?.length) {
          body.roomIds = payload.assignedRoomIds;
        } else {
          body.categoryId = payload.categoryId;
          body.numberOfRooms = Number(payload.roomCount || 1);
        }

        res = await adminApi.createBooking(body, payload.tenantId);

        if (res?.booking?._id && payload.paymentMethod && payload.paymentMethod !== 'Pay at Hotel') {
          try {
            await adminApi.createPayment({
              bookingId: res.booking._id,
              amount: Number(res.booking.totalAmount),
              method: PAYMENT_METHOD_TO_API[payload.paymentMethod] || 'CASH',
              paymentType: 'FULL',
            });
          } catch (payErr) {
            showToast(
              extractErrorMessage(payErr, 'Booking created, but payment could not be recorded yet.'),
              'info'
            );
          }
        }
        loadAdminWorkspace().catch(() => {});
      }

      const mapped = mapBooking(res.booking, { rooms: res.bookingRooms || [] });
      showToast(`Booking ${res.booking?.bookingNumber || mapped.id} created.`);
      return { ok: true, booking: mapped };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to create booking.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const checkInBooking = async ({ bookingId, assignedRoomId, advanceAmount, paymentMethod }) => {
    try {
      if (Number(advanceAmount) > 0) {
        await adminApi.createPayment({
          bookingId,
          amount: Number(advanceAmount),
          method: PAYMENT_METHOD_TO_API[paymentMethod] || 'CASH',
          paymentType: 'ADVANCE',
        });
      }
      await adminApi.checkIn(bookingId, assignedRoomId ? { roomIds: [assignedRoomId] } : {});
      await loadAdminWorkspace();
      showToast('Guest checked in successfully.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to check in guest.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const checkOutBooking = async ({ bookingId, extraChargesToAdd = [], paymentAmount = 0, paymentMethod }) => {
    try {
      if (extraChargesToAdd.length > 0) {
        const existingFolio = state.folios.find(
          (f) => f.bookingId === bookingId || f.bookingId?._id === bookingId
        );
        if (existingFolio) {
          for (const extra of extraChargesToAdd) {
            await adminApi.addFolioCharge(existingFolio._id, {
              chargeType: 'OTHER',
              amount: Number(extra.amount),
              description: extra.title,
            });
          }
        }
      }
      if (Number(paymentAmount) > 0) {
        await adminApi.createPayment({
          bookingId,
          amount: Number(paymentAmount),
          method: PAYMENT_METHOD_TO_API[paymentMethod] || 'CASH',
          paymentType: 'FINAL',
        });
      }
      await adminApi.checkOut(bookingId, {});
      await loadAdminWorkspace();
      showToast('Check-out completed. Room moved to Cleaning.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to check out guest.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateBooking = async (bookingId, updates) => {
    try {
      const existingBooking = state.bookings.find((b) => String(b.id) === String(bookingId));

      if (updates.status && Object.keys(updates).length === 1) {
        if (!existingBooking || updates.status !== existingBooking.status) {
          if (updates.status === 'Checked-in') {
            await adminApi.checkIn(bookingId);
          } else if (updates.status === 'Checked-out') {
            await adminApi.checkOut(bookingId);
          } else if (updates.status === 'Cancelled') {
            await adminApi.cancelBooking(bookingId, 'Cancelled by Hotel Admin');
          } else {
            await adminApi.updateBookingStatus(
              bookingId,
              BOOKING_STATUS_TO_API[updates.status] || updates.status
            );
          }
        }
      } else {
        const payload = {};
        if (updates.checkIn && updates.checkIn !== existingBooking?.checkIn) {
          payload.checkIn = updates.checkIn;
        }
        if (updates.checkOut && updates.checkOut !== existingBooking?.checkOut) {
          payload.checkOut = updates.checkOut;
        }
        if (updates.adults !== undefined && Number(updates.adults) !== Number(existingBooking?.adults)) {
          payload.adults = Number(updates.adults);
        }
        if (updates.children !== undefined && Number(updates.children) !== Number(existingBooking?.children)) {
          payload.children = Number(updates.children);
        }
        if (updates.notes !== undefined && updates.notes !== (existingBooking?.notes || '')) {
          payload.specialRequests = updates.notes;
        }
        if (Array.isArray(updates.assignedRoomIds) && updates.assignedRoomIds.length > 0) {
          const prevRoomIds = (existingBooking?.assignedRoomIds || []).map(String).sort().join(',');
          const nextRoomIds = updates.assignedRoomIds.map(String).sort().join(',');
          if (prevRoomIds !== nextRoomIds) {
            payload.roomIds = updates.assignedRoomIds;
          }
        } else if (updates.categoryId && updates.categoryId !== existingBooking?.categoryId) {
          payload.categoryId = updates.categoryId;
        }

        if (Object.keys(payload).length > 0) {
          await adminApi.updateBooking(bookingId, payload);
        }

        // Sync payment status & paid amount changes BEFORE check-out so final folio balance settles first
        const paymentChanged =
          (updates.paymentStatus && updates.paymentStatus !== existingBooking?.paymentStatus) ||
          (updates.paidAmount !== undefined &&
            Number(updates.paidAmount) !== Number(existingBooking?.paidAmount || 0));

        if (paymentChanged) {
          const currentPaid = Number(existingBooking?.paidAmount || 0);
          const bookingTotal = Number(existingBooking?.pricing?.totalAmount || 0);

          if (updates.paymentStatus === 'Refunded') {
            const activePayments = state.payments.filter(
              (p) =>
                String(p.bookingId) === String(bookingId) &&
                p.paymentType !== 'REFUND' &&
                (p.status === 'Paid' || p.status === 'Partially Paid')
            );
            for (const pay of activePayments) {
              await adminApi.refundPayment(pay.id, { reason: 'Refunded from Reservation Edit' });
            }
          } else {
            const targetPaid =
              updates.paymentStatus === 'Paid'
                ? Math.max(Number(updates.paidAmount || 0), bookingTotal)
                : updates.paymentStatus === 'Pending'
                ? 0
                : Number(updates.paidAmount ?? currentPaid);
            const delta = Number((targetPaid - currentPaid).toFixed(2));
            if (delta > 0) {
              await adminApi.createPayment({
                bookingId,
                amount: delta,
                method: PAYMENT_METHOD_TO_API[updates.paymentMethod] || 'CASH',
                paymentType: targetPaid >= bookingTotal ? 'FULL' : 'PARTIAL',
                notes: 'Recorded from Reservation Edit',
              });
            }
          }
        }

        if (updates.status && updates.status !== existingBooking?.status) {
          if (updates.status === 'Checked-in') {
            if (existingBooking?.status === 'Pending') {
              await adminApi.updateBookingStatus(bookingId, 'CONFIRMED');
            }
            await adminApi.checkIn(bookingId);
          } else if (updates.status === 'Checked-out') {
            await adminApi.checkOut(bookingId);
          } else if (updates.status === 'Cancelled') {
            await adminApi.cancelBooking(bookingId, 'Cancelled by Hotel Admin');
          } else {
            await adminApi.updateBookingStatus(
              bookingId,
              BOOKING_STATUS_TO_API[updates.status] || updates.status
            );
          }
        }
      }
      await loadAdminWorkspace();
      showToast('Reservation updated.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update reservation.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const cancelBooking = async (bookingId, reason = 'Cancelled via portal') => {
    try {
      if (auth.adminUser) {
        await adminApi.cancelBooking(bookingId, reason);
        await loadAdminWorkspace();
      } else {
        await customerApi.cancelBooking(bookingId, reason);
        await loadCustomerData();
      }
      showToast('Reservation cancelled.', 'info');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to cancel booking.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // ==================== ROOM CATEGORIES & ROOMS ====================
  const saveRoomCategory = async (branchId, payload) => {
    try {
      const body = {
        name: payload.name,
        description: payload.description || '',
        basePrice: Number(payload.basePrice),
        ...(payload.breakfastPrice !== undefined && payload.breakfastPrice !== '' ? { breakfastPrice: Number(payload.breakfastPrice) } : {}),
        maxOccupancy: Number(payload.maxOccupancy || (payload.maxAdults || 2) + (payload.maxChildren || 0)),
        bedConfiguration: payload.bedType || payload.bedConfiguration || 'King Bed',
        amenities: payload.amenities || [],
        images: Array.isArray(payload.images) && payload.images.length
          ? payload.images.filter(Boolean).slice(0, 3)
          : payload.image
          ? [payload.image]
          : [],
        ...(payload.totalRooms !== undefined && payload.totalRooms !== '' ? { totalRooms: Number(payload.totalRooms) } : {}),
      };
      let savedCategoryRes;
      if (payload.id) {
        savedCategoryRes = await adminApi.updateRoomCategory(payload.id, body);
        showToast(`Updated category '${body.name}'.`);
      } else {
        savedCategoryRes = await adminApi.createRoomCategory(body, branchId);
        showToast(`Created category '${body.name}'.`);
      }
      const mappedCat = savedCategoryRes?.category ? mapRoomCategory(savedCategoryRes.category, branchId) : null;
      if (mappedCat) {
        setState((prev) => ({
          ...prev,
          roomCategories: payload.id
            ? prev.roomCategories.map((c) => (c.id === mappedCat.id ? mappedCat : c))
            : [...prev.roomCategories, mappedCat],
        }));
      }
      await loadAdminWorkspace();
      loadPublicCatalog();
      return { ok: true, category: mappedCat };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save room category.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const deleteRoomCategory = async (id) => {
    try {
      await adminApi.deleteRoomCategory(id);
      await loadAdminWorkspace();
      showToast('Room category deactivated.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to delete room category.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const saveRoom = async (branchId, payload) => {
    try {
      const body = {
        categoryId: payload.categoryId,
        roomNumber: payload.roomNumber,
        floor: payload.floor,
        priceOverride: payload.priceOverride !== '' && payload.priceOverride !== null ? Number(payload.priceOverride) : null,
        description: payload.notes || payload.description || '',
      };
      let savedRoomRes;
      if (payload.id) {
        const existingRoom = state.rooms.find((r) => r.id === payload.id);
        savedRoomRes = await adminApi.updateRoom(payload.id, body);
        if (payload.status && existingRoom && payload.status !== existingRoom.status) {
          savedRoomRes = await adminApi.updateRoomStatus(
            payload.id,
            ROOM_STATUS_TO_API[payload.status] || payload.status
          );
        }
        showToast(`Updated Room ${body.roomNumber}.`);
      } else {
        savedRoomRes = await adminApi.createRoom(
          { ...body, status: ROOM_STATUS_TO_API[payload.status] || 'AVAILABLE' },
          branchId
        );
        showToast(`Created Room ${body.roomNumber}.`);
      }
      const mappedRoom = savedRoomRes?.room ? mapRoom(savedRoomRes.room, branchId) : null;
      if (mappedRoom) {
        setState((prev) => ({
          ...prev,
          rooms: payload.id
            ? prev.rooms.map((r) => (r.id === mappedRoom.id ? mappedRoom : r))
            : [...prev.rooms, mappedRoom],
        }));
      }
      await loadAdminWorkspace();
      return { ok: true, room: mappedRoom };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save room.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const deleteRoom = async (id) => {
    try {
      await adminApi.deleteRoom(id);
      await loadAdminWorkspace();
      showToast('Room removed.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to delete room.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateRoomStatus = async (id, status) => {
    try {
      await adminApi.updateRoomStatus(id, ROOM_STATUS_TO_API[status] || status);
      await loadAdminWorkspace();
      showToast(`Room status updated to ${status}.`);
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update room status.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const addBlockedDate = async (_branchId, blk) => {
    return updateRoomStatus(blk.roomId, 'Out of Service');
  };

  const removeBlockedDate = async (roomId) => {
    return updateRoomStatus(roomId, 'Available');
  };

  // ==================== HOUSEKEEPING & MAINTENANCE ====================
  const createHousekeepingTask = async (branchId, payload) => {
    try {
      const matchedStaff = state.employees.find((e) => e.name === payload.assignedTo || e.id === payload.staffId);
      await adminApi.createHousekeepingTask(
        {
          roomId: payload.roomId,
          taskType: payload.taskType || 'Cleaning',
          description: payload.description || '',
          ...(matchedStaff ? { staffId: matchedStaff.membershipId } : {}),
        },
        branchId
      );
      await loadAdminWorkspace();
      showToast('Housekeeping task created.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to create housekeeping task.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateHousekeepingTask = async (taskId, updates) => {
    try {
      if (updates.status) {
        await adminApi.updateHousekeepingStatus(taskId, {
          status: HOUSEKEEPING_TO_API[updates.status] || updates.status,
          inspectionPassed: updates.status === 'Completed',
        });
      } else {
        await adminApi.updateHousekeepingTask(taskId, updates);
      }
      await loadAdminWorkspace();
      showToast('Housekeeping task updated.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update housekeeping task.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const saveMaintenanceRequest = async (branchId, payload) => {
    try {
      const room =
        state.rooms.find((r) => r.id === payload.roomId || r.roomNumber === payload.roomNumber) ||
        state.rooms[0];
      if (!room) {
        throw new Error('Select a valid room for maintenance request.');
      }

      if (payload.id) {
        if (payload.status) {
          await adminApi.updateMaintenanceStatus(
            payload.id,
            MAINTENANCE_STATUS_TO_API[payload.status] || payload.status
          );
        } else {
          await adminApi.updateMaintenanceRequest(payload.id, {
            issue: payload.title,
            description: payload.description || '',
            priority: String(payload.priority || 'MEDIUM').toUpperCase(),
          });
        }
        showToast('Maintenance request updated.');
      } else {
        await adminApi.createMaintenanceRequest(
          {
            roomId: room.id,
            issue: payload.title || payload.issue,
            description: payload.description || '',
            priority: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(String(payload.priority).toUpperCase())
              ? String(payload.priority).toUpperCase()
              : 'MEDIUM',
            markRoomUnderMaintenance: true,
          },
          branchId
        );
        showToast('Maintenance ticket created.');
      }
      await loadAdminWorkspace();
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save maintenance request.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // ==================== GUESTS / CRM ====================
  const saveGuest = async (_branchId, payload) => {
    try {
      const body = {
        name: payload.name,
        phone: payload.phone,
        email: payload.email || null,
        idType: ID_TYPE_TO_API[payload.idType] || 'PASSPORT',
        idNumber: payload.idNumber || '',
        isVIP: Boolean(payload.vip),
        preferences: payload.preferences || payload.specialRequests || '',
      };
      if (payload.id) {
        await adminApi.updateGuest(payload.id, body);
        showToast('Guest profile updated.');
      } else {
        await adminApi.createGuest(body);
        showToast('Guest added to directory.');
      }
      await loadAdminWorkspace();
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save guest.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const archiveGuest = async (guestId) => {
    try {
      const current = state.guests.find((g) => g.id === guestId);
      const nextStatus = current?.archived ? 'ACTIVE' : 'INACTIVE';
      await adminApi.updateGuestStatus(guestId, nextStatus);
      await loadAdminWorkspace();
      showToast(`Guest marked ${nextStatus}.`);
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update guest status.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // ==================== STAFF ====================
  const saveEmployee = async (_branchId, payload) => {
    try {
      if (payload.id) {
        await adminApi.updateStaff(payload.id, {
          name: payload.name,
          phone: payload.phone || null,
          ...(payload.roleId ? { roleId: payload.roleId } : {}),
        });
        await adminApi.updateStaffStatus(payload.id, payload.active ? 'ACTIVE' : 'INACTIVE');
        showToast('Staff member updated.');
      } else {
        const matchedRole =
          state.roles.find((r) => r._id === payload.roleId) ||
          state.roles.find((r) => r.code !== 'TENANT_OWNER' && r.code !== 'SUPER_ADMIN' && r.code !== 'CUSTOMER');
        await adminApi.createStaff({
          name: payload.name,
          email: payload.email,
          phone: payload.phone || null,
          roleId: matchedRole?._id || payload.roleId,
          branchIds: state.branches.map((b) => b._id),
          password: payload.password || 'StaffPass@123',
        });
        showToast('Staff member onboarded.');
      }
      await loadAdminWorkspace();
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save staff member.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateStaffModules = async (membershipId, allowedModules) => {
    try {
      const res = await adminApi.updateStaffModules(membershipId, allowedModules);
      await loadAdminWorkspace();
      showToast(
        allowedModules === null
          ? 'Reset member permissions to role defaults.'
          : 'Staff module permissions updated.'
      );
      return { ok: true, staff: res?.staff };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update staff module permissions.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // ==================== COUPONS & RATES ====================
  const saveCoupon = async (_branchId, payload) => {
    try {
      const conditionType = String(payload.conditionType || 'NONE').toUpperCase();
      const body = {
        code: String(payload.code || '').trim().toUpperCase(),
        title: String(payload.title || '').trim() || `${String(payload.code || '').trim().toUpperCase()} Offer`,
        discountType: String(payload.discountType).toUpperCase() === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
        discountValue: Number(payload.discountValue),
        minimumBookingAmount: Number(payload.minBookingAmount || 0),
        maximumDiscount: payload.maxDiscount ? Number(payload.maxDiscount) : null,
        validFrom: payload.startDate,
        validUntil: payload.expiryDate,
        usageLimit: payload.usageLimit ? Number(payload.usageLimit) : null,
        conditionType,
        perUserLimit:
          conditionType === 'FIRST_BOOKING'
            ? Math.max(1, Number(payload.perUserLimit || 1))
            : payload.perUserLimit
            ? Math.max(1, Number(payload.perUserLimit))
            : null,
        status: payload.active === false ? 'INACTIVE' : 'ACTIVE',
      };
      if (payload.id) {
        await adminApi.updateCoupon(payload.id, body);
        showToast(`Updated coupon ${body.code}.`);
      } else {
        await adminApi.createCoupon(body);
        showToast(`Created coupon ${body.code}.`);
      }
      await loadAdminWorkspace();
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save coupon.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const deleteCoupon = async (id) => {
    try {
      await adminApi.deleteCoupon(id);
      await loadAdminWorkspace();
      showToast('Coupon deactivated.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to delete coupon.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const saveRateRule = async (branchId, payload) => {
    try {
      const daysOfWeek = Array.isArray(payload.daysOfWeek)
        ? payload.daysOfWeek.map(Number)
        : payload.type === 'Weekend'
          ? [0, 5, 6]
          : [];
      const baseBody = {
        name: payload.name,
        startDate: payload.startDate,
        endDate: payload.endDate,
        price: Number(payload.adjustmentValue),
        rateType: String(payload.adjustmentType).toUpperCase() === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
        daysOfWeek,
        priority: Number(payload.priority ?? (daysOfWeek.length > 0 ? 5 : 0)),
        status: payload.active === false ? 'INACTIVE' : 'ACTIVE',
      };
      if (payload.id) {
        const categoryId =
          payload.categoryId && payload.categoryId !== 'ALL'
            ? payload.categoryId
            : state.roomCategories.find((c) => c.propertyId === branchId || c.tenantId === branchId)?.id ||
              state.roomCategories[0]?.id;
        await adminApi.updateRate(payload.id, { ...baseBody, categoryId });
        showToast('Rate rule updated.');
      } else if (!payload.categoryId || payload.categoryId === 'ALL') {
        const branchCategories = state.roomCategories.filter(
          (c) => c.propertyId === branchId || c.tenantId === branchId
        );
        const targets = branchCategories.length ? branchCategories : state.roomCategories.slice(0, 1);
        await Promise.all(
          targets.map((cat) => adminApi.createRate({ ...baseBody, categoryId: cat.id }, branchId))
        );
        showToast(`Rate rule created for ${targets.length} room ${targets.length === 1 ? 'category' : 'categories'}.`);
      } else {
        await adminApi.createRate({ ...baseBody, categoryId: payload.categoryId }, branchId);
        showToast('Rate rule created.');
      }
      await loadAdminWorkspace();
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save rate rule.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const deleteRateRule = async (id) => {
    try {
      await adminApi.deleteRate(id);
      await loadAdminWorkspace();
      showToast('Rate rule deleted.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to delete rate rule.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // ==================== PAYMENTS & BILLING ====================
  const recordManualPayment = async (_branchId, { bookingId, amount, method, notes }) => {
    try {
      const targetBooking = state.bookings.find((b) => String(b.id) === String(bookingId));
      const remainingDue = Number(
        targetBooking?.balanceDue ??
          Math.max(0, Number(targetBooking?.pricing?.totalAmount || 0) - Number(targetBooking?.paidAmount || 0))
      );
      await adminApi.createPayment({
        bookingId,
        amount: Number(amount),
        method: PAYMENT_METHOD_TO_API[method] || 'CASH',
        paymentType: remainingDue > 0 && Number(amount) >= remainingDue ? 'FINAL' : 'PARTIAL',
        notes: notes || 'Desk collection',
      });
      loadAdminWorkspace().catch(() => {});
      showToast('Payment recorded successfully.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to record payment.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const refundPayment = async (paymentId, amount, reason = 'Refunded by Hotel Admin') => {
    try {
      await adminApi.refundPayment(paymentId, {
        ...(amount ? { amount: Number(amount) } : {}),
        reason: reason || 'Refunded by Hotel Admin',
      });
      await loadAdminWorkspace();
      showToast('Refund processed.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to process refund.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const cancelRefund = async (paymentId, reason = 'Refund cancelled by Hotel Admin') => {
    try {
      await adminApi.cancelRefund(paymentId, {
        reason: reason || 'Refund cancelled by Hotel Admin',
      });
      await loadAdminWorkspace();
      showToast('Refund cancelled and payment restored.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to cancel refund.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // ==================== SERVICES, DINING & ORDERS ====================
  const saveService = async (branchId, payload) => {
    try {
      const body = {
        name: payload.name,
        description: payload.description || '',
        price: Number(payload.price),
        chargeType: String(payload.category || payload.chargeType || 'SERVICE').toUpperCase() === 'SPA'
          ? 'SPA'
          : String(payload.category || '').toUpperCase() === 'LAUNDRY'
          ? 'LAUNDRY'
          : 'SERVICE',
        status: payload.available === false ? 'INACTIVE' : 'ACTIVE',
      };
      if (payload.id) {
        await adminApi.updateService(payload.id, body);
        showToast('Service updated.');
      } else {
        await adminApi.createService(body, branchId);
        showToast('Service created.');
      }
      await loadAdminWorkspace();
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save service.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const deleteService = async (id) => {
    try {
      await adminApi.deleteService(id);
      await loadAdminWorkspace();
      showToast('Service deactivated.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to delete service.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const saveMenuItem = async (branchId, payload) => {
    return saveService(branchId, { ...payload, category: 'DINING', chargeType: 'DINING' });
  };

  const deleteMenuItem = async (id) => deleteService(id);

  const createRoomServiceOrder = async ({ bookingId, serviceId, quantity = 1, notes = '' }) => {
    try {
      await adminApi.createServiceOrder({ bookingId, serviceId, quantity: Number(quantity), notes });
      await loadAdminWorkspace();
      showToast('Service order created.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to create service order.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateOrderStatus = async (orderId, status) => {
    try {
      await adminApi.updateServiceOrderStatus(
        orderId,
        SERVICE_ORDER_STATUS_TO_API[status] || status
      );
      await loadAdminWorkspace();
      showToast(`Order marked ${status}.`);
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update order status.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const postOrderToGuestBill = async (orderId) => {
    return updateOrderStatus(orderId, 'Delivered');
  };

  // ==================== TABLE RESERVATIONS ====================
  const createTableReservation = async (propertyId, payload) => {
    try {
      const hasCustomer = Boolean(getStorageItem(CUSTOMER_TOKEN_KEY) && auth.customerUser);
      const data = hasCustomer
        ? await customerApi.createTableReservation({ propertyId, ...payload })
        : await publicApi.createTableReservation(propertyId, payload);
      if (hasCustomer) {
        await loadCustomerData();
      }
      if (auth.adminUser) {
        await loadAdminWorkspace();
      }
      showToast('Table reservation submitted.');
      return { ok: true, reservation: data?.reservation };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to reserve table.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateTableReservationStatus = async (reservationId, status, adminNote = '') => {
    try {
      await adminApi.updateTableReservationStatus(reservationId, status, adminNote);
      await loadAdminWorkspace();
      showToast(
        status === 'APPROVED'
          ? 'Table reservation approved & guest notified.'
          : 'Table reservation cancelled & guest notified.'
      );
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to update table reservation.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const cancelCustomerTableReservation = async (reservationId, reason = '') => {
    try {
      await customerApi.cancelTableReservation(reservationId, reason);
      await loadCustomerData();
      showToast('Table reservation cancelled.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to cancel table reservation.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  // ==================== HOTEL PROFILE & CMS ====================
  const updateHotelProfile = async (branchId, updates) => {
    try {
      const payload = {};
      if (updates.name !== undefined) payload.hotelName = updates.name;
      if (updates.slug !== undefined) payload.slug = updates.slug;
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.email !== undefined) payload.email = updates.email;
      if (updates.phone !== undefined) payload.phone = updates.phone;
      if (updates.address !== undefined) payload.address = updates.address;
      if (updates.city !== undefined) payload.city = updates.city;
      if (updates.state !== undefined) payload.state = updates.state;
      if (updates.gstin !== undefined) payload.GSTIN = updates.gstin;
      const nextGstRate = updates.gstRate ?? updates.settings?.gstRate;
      if (nextGstRate !== undefined && nextGstRate !== '') {
        payload.gstRate = Number(nextGstRate);
      }
      if (updates.checkInTime !== undefined) payload.checkInTime = updates.checkInTime;
      if (updates.checkOutTime !== undefined) payload.checkOutTime = updates.checkOutTime;
      if (updates.roomServiceSettings !== undefined) payload.roomServiceSettings = updates.roomServiceSettings;
      if (updates.isPublished !== undefined) payload.isPublished = Boolean(updates.isPublished);
      if (updates.policies) {
        payload.policies = Object.values(updates.policies).filter(Boolean);
      }
      await adminApi.saveHotelProfile(payload, branchId);
      await loadAdminWorkspace();
      await loadPublicCatalog();
      showToast('Hotel profile saved to database.');
      return { ok: true };
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to save hotel profile.');
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
  };

  const updateHotelCms = async (branchId, _cmsUpdates, rootUpdates = {}) => {
    return updateHotelProfile(branchId, {
      ...rootUpdates,
      isPublished: true,
    });
  };

  // ==================== NOTIFICATIONS & WISHLIST ====================
  const markNotificationRead = async (id) => {
    try {
      await adminApi.markNotificationRead(id);
      await loadAdminWorkspace();
    } catch {
      // ignore
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await adminApi.markAllNotificationsRead();
      await loadAdminWorkspace();
      showToast('All notifications marked read.');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update notifications.'), 'error');
    }
  };

  const markCustomerNotificationRead = async (id) => {
    try {
      await customerApi.markNotificationRead(id);
      setState((prev) => ({
        ...prev,
        customerNotifications: prev.customerNotifications.map((item) =>
          item.id === id ? { ...item, read: true } : item
        ),
      }));
    } catch {
      // ignore
    }
  };

  const markAllCustomerNotificationsRead = async () => {
    try {
      await customerApi.markAllNotificationsRead();
      setState((prev) => ({
        ...prev,
        customerNotifications: prev.customerNotifications.map((item) => ({ ...item, read: true })),
      }));
      showToast('All notifications marked as read.');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update notifications.'), 'error');
    }
  };

  const addReview = (review) => {
    setState((prev) => ({
      ...prev,
      reviews: [{ id: `rev-${Date.now()}`, ...review, date: TODAY }, ...prev.reviews],
    }));
    showToast('Review added.');
  };

  const subscribeNewsletter = () => {
    showToast('Thank you for subscribing to heritage updates.');
  };

  const resetDemoData = async () => {
    await loadPublicCatalog();
    if (auth.adminUser) await loadAdminWorkspace();
    if (auth.customerUser) await loadCustomerData();
    showToast('Synced latest live data from MongoDB.');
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
    reloadPublicCatalog: loadPublicCatalog,
    loadPublicHotelBySlug,
    reloadCustomerData: loadCustomerData,
    reloadAdminWorkspace: loadAdminWorkspace,
    getTenantPlan,
    hasPlanFeature,
    loginCustomer,
    signupCustomer,
    updateCustomerProfile,
    logoutCustomer,
    loginHotelAdmin,
    switchAdminBranch,
    logoutHotelAdmin,
    clearAdminTabSession,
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
    saveGuest,
    archiveGuest,
    saveEmployee,
    updateStaffModules,
    saveCoupon,
    deleteCoupon,
    saveRateRule,
    deleteRateRule,
    recordManualPayment,
    refundPayment,
    cancelRefund,
    saveMenuItem,
    deleteMenuItem,
    createRoomServiceOrder,
    updateOrderStatus,
    postOrderToGuestBill,
    createTableReservation,
    updateTableReservationStatus,
    cancelCustomerTableReservation,
    saveService,
    deleteService,
    updateHotelProfile,
    updateHotelCms,
    markNotificationRead,
    markAllNotificationsRead,
    markCustomerNotificationRead,
    markAllCustomerNotificationsRead,
    addReview,
    subscribeNewsletter,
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
