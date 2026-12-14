import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import {
  BedDouble,
  CheckCircle2,
  ChefHat,
  Clock,
  Lock,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import { Modal } from '../../components/common/Modal';
import TaxInvoiceModal from '../../components/common/TaxInvoiceModal';
import { customerApi, publicApi, websiteImageUrl } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';

function resolveImage(url) {
  if (!url) return '';
  if (url.startsWith('/public/')) return websiteImageUrl(url);
  return url;
}

const ORDER_STEPS = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
];

const FOOD_LABELS = {
  VEGETARIAN: 'Veg',
  NON_VEGETARIAN: 'Non-Veg',
  VEGAN: 'Vegan',
  EGG: 'Egg',
};

export default function RoomServicePage({ embedded = false }) {
  const { auth, showToast, loadCustomerData } = useHotelSaaS();
  const outletCtx = useOutletContext() || {};
  const hotel = outletCtx.hotel;
  const location = useLocation();

  const [bookings, setBookings] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [orders, setOrders] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sectionTab, setSectionTab] = useState('menu');

  const [cart, setCart] = useState([]);
  const [orderNotes, setOrderNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  const [pickerItem, setPickerItem] = useState(null);
  const [pickerServingId, setPickerServingId] = useState('');
  const [pickerAddonIds, setPickerAddonIds] = useState([]);
  const [pickerQty, setPickerQty] = useState(1);
  const [pickerNotes, setPickerNotes] = useState('');
  const [selectedBillOrder, setSelectedBillOrder] = useState(null);

  const loadBookingsAndOrders = useCallback(async () => {
    if (!auth.customerUser) return;
    setLoadingBookings(true);
    try {
      const [eligRes, ordersRes] = await Promise.all([
        customerApi.getRoomServiceEligibleBookings(),
        customerApi.getRoomServiceOrders(),
      ]);
      const list = eligRes.bookings || [];
      setBookings(list);
      setOrders(ordersRes.orders || []);

      const activeEligible = list.filter((b) => b.eligibleForRoomService);
      if (activeEligible.length) {
        setSelectedBookingId((prev) => {
          if (prev && activeEligible.some((b) => b._id === prev)) return prev;
          return activeEligible[0]._id;
        });
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to load your stays or room service orders.', 'error');
    } finally {
      setLoadingBookings(false);
    }
  }, [auth.customerUser, showToast]);

  useEffect(() => {
    loadBookingsAndOrders();
  }, [loadBookingsAndOrders]);

  useEffect(() => {
    const onSync = () => {
      loadBookingsAndOrders();
    };
    window.addEventListener('dining-sync', onSync);
    return () => window.removeEventListener('dining-sync', onSync);
  }, [loadBookingsAndOrders]);

  const activeBooking = useMemo(
    () => bookings.find((b) => b._id === selectedBookingId && b.eligibleForRoomService) || null,
    [bookings, selectedBookingId]
  );

  const upcomingBookings = useMemo(
    () => bookings.filter((b) => ['CONFIRMED', 'PENDING'].includes(b.bookingStatus)),
    [bookings]
  );

  const checkedOutBookings = useMemo(
    () => bookings.filter((b) => b.bookingStatus === 'CHECKED_OUT'),
    [bookings]
  );

  const stayEndedBookings = useMemo(
    () => bookings.filter((b) => b.accessStatus === 'STAY_ENDED' || b.stayDateEnded),
    [bookings]
  );

  useEffect(() => {
    if (activeBooking?.rooms?.length) {
      setSelectedRoomId((prev) =>
        prev && activeBooking.rooms.some((r) => String(r._id) === String(prev))
          ? prev
          : String(activeBooking.rooms[0]._id)
      );
    } else {
      setSelectedRoomId('');
    }
  }, [activeBooking]);

  const targetPropertyId =
    activeBooking?.propertyId?._id || activeBooking?.propertyId || '';

  const loadRoomServiceMenu = useCallback(async () => {
    if (!targetPropertyId) {
      setCategories([]);
      setMenuItems([]);
      return;
    }
    setLoadingMenu(true);
    try {
      const res = await publicApi.getHotelMenus(targetPropertyId, { roomServiceOnly: true });
      setCategories(res.categories || []);
      setMenuItems(res.items || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not load Room Service menu.', 'error');
    } finally {
      setLoadingMenu(false);
    }
  }, [targetPropertyId, showToast]);

  useEffect(() => {
    loadRoomServiceMenu();
  }, [loadRoomServiceMenu]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      const catId = item.categoryId?._id || item.categoryId;
      if (activeCategory !== 'ALL' && catId !== activeCategory) return false;
      if (!q) return true;
      return `${item.name} ${item.shortDescription || ''} ${item.description || ''} ${item.cuisineType || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [menuItems, activeCategory, search]);

  const activeOrders = useMemo(
    () => orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)),
    [orders]
  );
  const previousOrders = useMemo(
    () => orders.filter((o) => ['COMPLETED', 'CANCELLED'].includes(o.status)),
    [orders]
  );

  const openPicker = (dish) => {
    const avail = (dish.servingOptions || []).filter((o) => o.isAvailable !== false);
    const def = avail.find((o) => o.isDefault) || avail[0] || dish.servingOptions?.[0];
    setPickerItem(dish);
    setPickerServingId(def?._id || '');
    setPickerAddonIds([]);
    setPickerQty(1);
    setPickerNotes('');
  };

  const toggleAddon = (group, optId) => {
    const maxSel = Number(group.maxSelections || 1);
    setPickerAddonIds((prev) => {
      if (prev.includes(optId)) return prev.filter((id) => id !== optId);
      const groupIds = new Set((group.options || []).map((o) => o._id));
      const inGroup = prev.filter((id) => groupIds.has(id));
      if (inGroup.length >= maxSel) {
        if (maxSel === 1) return [...prev.filter((id) => !groupIds.has(id)), optId];
        return prev;
      }
      return [...prev, optId];
    });
  };

  const addDishToTray = () => {
    if (!pickerItem) return;
    const serving =
      (pickerItem.servingOptions || []).find((o) => String(o._id) === String(pickerServingId)) ||
      pickerItem.servingOptions?.[0];
    if (!serving) {
      showToast('Select a serving size.', 'error');
      return;
    }
    const chosenAddons = [];
    for (const group of pickerItem.customizationGroups || []) {
      const selected = (group.options || []).filter((o) => pickerAddonIds.includes(o._id));
      if (group.isRequired && selected.length < Number(group.minSelections || 1)) {
        showToast(`Select required option under ${group.name}.`, 'error');
        return;
      }
      for (const opt of selected) {
        chosenAddons.push({
          optionId: opt._id,
          name: opt.name,
          additionalPrice: Number(opt.additionalPrice || 0),
        });
      }
    }
    const addonsSum = chosenAddons.reduce((sum, a) => sum + a.additionalPrice, 0);
    const unitTotal = Number(serving.price || 0) + addonsSum;
    setCart((prev) => [
      ...prev,
      {
        key: `${pickerItem._id}-${serving._id || serving.name}-${Date.now()}-${Math.random()}`,
        menuItemId: pickerItem._id,
        name: pickerItem.name,
        servingOptionId: serving._id,
        servingName: serving.name,
        unitPrice: Number(serving.price || 0),
        addons: chosenAddons,
        addonOptionIds: chosenAddons.map((a) => a.optionId),
        addonsTotalPerUnit: addonsSum,
        quantity: Number(pickerQty || 1),
        lineEstimate: unitTotal * Number(pickerQty || 1),
        specialInstructions: pickerNotes.trim(),
      },
    ]);
    setPickerItem(null);
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.key !== key) return line;
          const nextQty = line.quantity + delta;
          if (nextQty <= 0) return null;
          const unitPlus = line.unitPrice + line.addonsTotalPerUnit;
          return { ...line, quantity: nextQty, lineEstimate: unitPlus * nextQty };
        })
        .filter(Boolean)
    );
  };

  const rsSettings = activeBooking?.roomServiceSettings || {
    enabled: true,
    startTime: '00:00',
    endTime: '23:59',
    minOrderAmount: 0,
    serviceChargeRate: 0,
  };
  const subtotalEstimate = cart.reduce((sum, l) => sum + l.lineEstimate, 0);
  const serviceChargeEstimate =
    Math.round(subtotalEstimate * (Number(rsSettings.serviceChargeRate || 0) / 100) * 100) / 100;
  const taxEstimate = Math.round((subtotalEstimate + serviceChargeEstimate) * 0.18 * 100) / 100;
  const totalEstimate = Math.round((subtotalEstimate + serviceChargeEstimate + taxEstimate) * 100) / 100;

  const placeOrder = async (e) => {
    e.preventDefault();
    if (!activeBooking) {
      showToast('Room Service will be available after you check in.', 'error');
      return;
    }
    if (!cart.length) {
      showToast('Add dishes to your Room Service cart first.', 'error');
      return;
    }
    setPlacing(true);
    try {
      const res = await customerApi.createRoomServiceOrder({
        bookingId: activeBooking._id,
        roomId: selectedRoomId || undefined,
        specialInstructions: orderNotes.trim(),
        items: cart.map((l) => ({
          menuItemId: l.menuItemId,
          servingOptionId: l.servingOptionId,
          servingName: l.servingName,
          addonOptionIds: l.addonOptionIds,
          quantity: l.quantity,
          specialInstructions: l.specialInstructions,
        })),
        idempotencyKey: `web-rs-${activeBooking._id}-${Date.now()}`,
      });
      setCart([]);
      setOrderNotes('');
      showToast(`Room Service order ${res?.order?.orderNumber || ''} confirmed!`);
      setSectionTab('orders');
      Promise.all([loadBookingsAndOrders(), loadCustomerData()]).catch(() => {});
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to place Room Service order.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      await customerApi.cancelRoomServiceOrder(orderId, 'Cancelled by guest');
      showToast('Room Service order cancelled and folio charge reversed.');
      await Promise.all([loadBookingsAndOrders(), loadCustomerData()]);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel order.', 'error');
    }
  };

  const buildOrderBillInvoice = (order) => {
    const prop = order.propertyId || {};
    return {
      title: 'Room Service Folio Bill',
      hotelName: prop.hotelName || prop.name || hotel?.name || 'Hotel Property',
      hotelAddress: [prop.address, prop.city, prop.state].filter(Boolean).join(', '),
      hotelPhone: prop.phone || '',
      gstin: prop.GSTIN || '',
      invoiceNumber: order.billNumber || `RSB-${order.orderNumber}`,
      bookingRef: order.bookingId?.bookingNumber || String(order.bookingId || ''),
      ticketNumber: order.orderNumber,
      roomLabel: `Suite / Room ${order.roomNumber || 'Assigned'}`,
      checkIn: order.bookingId?.checkIn ? String(order.bookingId.checkIn).slice(0, 10) : '',
      checkOut: order.bookingId?.checkOut ? String(order.bookingId.checkOut).slice(0, 10) : '',
      guestName: order.guestName || auth.customerUser?.name || 'Guest',
      guestEmail: auth.customerUser?.email || '',
      guestPhone: auth.customerUser?.phone || '',
      paymentMethod:
        order.paymentStatus === 'CHARGED_TO_ROOM'
          ? 'Charged to Room Folio'
          : order.paymentStatus || 'Folio',
      paymentStatus:
        order.paymentStatus === 'CHARGED_TO_ROOM' ? 'Folio Posted' : order.paymentStatus || 'UNPAID',
      issuedDate: new Date(order.createdAt).toISOString().slice(0, 10),
      lineItems: (order.items || []).map((item) => ({
        title: `${item.name} (${item.servingName})`,
        subtitle: item.addons?.length
          ? `Add-ons: ${item.addons.map((a) => `${a.name} (+${formatINR(a.additionalPrice)})`).join(', ')}`
          : '',
        qtyLabel: `${item.quantity}`,
        amount: item.lineSubtotal,
      })),
      subtotal: order.subtotal,
      serviceChargeRate: order.serviceChargeRate || 0,
      serviceChargeAmount: order.serviceChargeAmount || 0,
      gstRate: Math.round((order.taxRate || 0.18) * 100),
      gstAmount: order.taxAmount,
      totalAmount: order.totalAmount,
      paidAmount: order.paymentStatus === 'PAID' ? order.totalAmount : 0,
      balanceDue: order.paymentStatus === 'PAID' ? 0 : order.totalAmount,
    };
  };

  if (!auth.customerUser) {
    return (
      <div className="bg-[#FBF9F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center space-y-4 shadow-sm">
            <BedDouble className="w-10 h-10 text-[#542B32] mx-auto" />
            <h1 className="font-serif text-3xl text-[#1C1917]">In-Suite Room Service</h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Sign in with your guest credentials to verify your checked-in suite, customize dishes,
              track live preparation status, and view Room Service folio bills.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                to={`/auth/login?redirect=${encodeURIComponent(location.pathname)}`}
                className="px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
              >
                Sign In to Continue
              </Link>
              <Link
                to="/hotels"
                className="px-5 py-2.5 border border-[#E6DEC8] text-xs font-semibold text-[#1C1917] rounded-lg"
              >
                Explore Hotels
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const eligibleOnly = bookings.filter((b) => b.eligibleForRoomService);
  const currentRoomObj = activeBooking?.rooms?.find(
    (r) => String(r._id) === String(selectedRoomId)
  );

  const outerClass = embedded ? 'space-y-6' : 'bg-[#FBF9F5] py-10 sm:py-14';
  const containerClass = embedded ? 'space-y-6' : 'max-w-7xl mx-auto px-4 sm:px-6 space-y-8';

  return (
    <div className={outerClass}>
      <div className={containerClass}>
        {/* Dashboard Header */}
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#EFEAE0] pb-5">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
                In-Suite Culinary Service
              </div>
              <h1 className="font-serif text-3xl text-[#1C1917] mt-1">
                Welcome back, {auth.customerUser.name}
              </h1>
              <p className="text-xs text-[#57534E] mt-1">
                {activeBooking
                  ? `Room Service is active for ${activeBooking.propertyId?.hotelName || activeBooking.propertyId?.name} · Suite / Room ${currentRoomObj?.roomNumber || activeBooking.roomNumbers?.[0] || ''}`
                  : 'Room Service automatically unlocks once Front Desk completes check-in and allocates your room.'}
              </p>
            </div>
            <button
              type="button"
              onClick={loadBookingsAndOrders}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E6DEC8] rounded-lg text-xs font-semibold text-[#1C1917] bg-[#FAF8F4] cursor-pointer self-start"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
            </button>
          </div>

          {loadingBookings && !bookings.length ? (
            <div className="py-4 text-sm text-[#57534E]">Verifying check-in &amp; room allocation…</div>
          ) : !eligibleOnly.length ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-serif text-xl text-[#1C1917]">
                    {stayEndedBookings.length && !upcomingBookings.length
                      ? 'Your stay dates have ended.'
                      : 'Room Service will be available after you check in.'}
                  </h2>
                  <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                    {stayEndedBookings.length && !upcomingBookings.length
                      ? 'New Room Service orders are disabled after your booked check-out date passes. Please contact Front Desk to extend your stay or complete checkout.'
                      : 'To protect guest privacy and ensure accurate folio billing, in-suite food ordering opens automatically once your stay status is Checked In with an allocated room.'}
                  </p>
                </div>
              </div>
              {stayEndedBookings.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 pt-2">
                  {stayEndedBookings.map((b) => (
                    <div
                      key={b._id}
                      className="rounded-lg border border-amber-200 bg-white p-3.5 text-xs space-y-1"
                    >
                      <div className="font-mono font-semibold text-[#542B32]">
                        {b.bookingNumber} · Stay Ended
                      </div>
                      <div className="font-semibold text-[#1C1917]">
                        {b.propertyId?.hotelName || b.propertyId?.name}
                        {b.roomNumbers?.length ? ` · Room ${b.roomNumbers.join(', ')}` : ''}
                      </div>
                      <div className="text-[#57534E]">
                        Booked Dates: {String(b.checkIn).slice(0, 10)} → {String(b.checkOut).slice(0, 10)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {upcomingBookings.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 pt-2">
                  {upcomingBookings.map((b) => (
                    <div
                      key={b._id}
                      className="rounded-lg border border-[#E6DEC8] bg-white p-3.5 text-xs space-y-1"
                    >
                      <div className="font-mono font-semibold text-[#542B32]">{b.bookingNumber}</div>
                      <div className="font-semibold text-[#1C1917]">
                        {b.propertyId?.hotelName || b.propertyId?.name}
                      </div>
                      <div className="text-[#57534E]">
                        Check-in: {String(b.checkIn).slice(0, 10)} → Check-out: {String(b.checkOut).slice(0, 10)} · Status: <strong>{b.bookingStatus}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {checkedOutBookings.length > 0 && !upcomingBookings.length && (
                <p className="text-xs text-[#57534E]">
                  Your past stay has checked out. New orders are disabled, while previous Room Service
                  orders &amp; bills remain archived below.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F4] p-3.5">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A6A33] font-semibold">
                    Allocated Room
                  </div>
                  <div className="font-serif text-xl text-[#1C1917] mt-0.5">
                    Room {currentRoomObj?.roomNumber || activeBooking.roomNumbers?.[0]}
                  </div>
                  <div className="text-[11px] text-[#57534E]">
                    {activeBooking.propertyId?.hotelName || activeBooking.propertyId?.name}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F4] p-3.5">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A6A33] font-semibold">
                    Active Stay
                  </div>
                  <div className="font-mono text-sm font-semibold text-[#542B32] mt-1">
                    {activeBooking.bookingNumber}
                  </div>
                  <div className="text-[11px] text-[#57534E]">
                    {String(activeBooking.checkIn).slice(0, 10)} → {String(activeBooking.checkOut).slice(0, 10)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F4] p-3.5">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A6A33] font-semibold">
                    Availability
                  </div>
                  <div className="text-sm font-semibold text-emerald-700 mt-1">
                    {activeBooking.withinOperatingHours ? 'Open Now' : 'Outside Hours'}
                  </div>
                  <div className="text-[11px] text-[#57534E]">
                    Hours: {rsSettings.startTime} – {rsSettings.endTime}
                    {rsSettings.minOrderAmount > 0 ? ` · Min ${formatINR(rsSettings.minOrderAmount)}` : ''}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F4] p-3.5">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A6A33] font-semibold">
                    Orders
                  </div>
                  <div className="font-serif text-xl text-[#1C1917] mt-0.5">
                    {activeOrders.length} Active · {previousOrders.length} Past
                  </div>
                  <div className="text-[11px] text-[#57534E]">Tracked in real time</div>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F4] p-3.5">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A6A33] font-semibold">
                    Room Service Charges
                  </div>
                  <div className="font-mono text-lg font-bold text-[#542B32] mt-0.5">
                    {formatINR(activeBooking.folioSummary?.roomServiceChargesTotal || 0)}
                  </div>
                  <div className="text-[11px] text-[#57534E]">
                    Folio Due: {formatINR(activeBooking.folioSummary?.balanceDue || 0)}
                  </div>
                </div>
              </div>

              {(eligibleOnly.length > 1 || (activeBooking.rooms || []).length > 1) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#542B32] mb-1">
                      Select Checked-In Stay
                    </label>
                    <select
                      value={selectedBookingId}
                      onChange={(e) => setSelectedBookingId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg bg-[#FAF8F4]"
                    >
                      {eligibleOnly.map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.propertyId?.hotelName || b.propertyId?.name} · {b.bookingNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#542B32] mb-1">
                      Deliver to Room
                    </label>
                    <select
                      value={selectedRoomId}
                      onChange={(e) => setSelectedRoomId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg bg-[#FAF8F4]"
                    >
                      {(activeBooking.rooms || []).map((r) => (
                        <option key={r._id} value={r._id}>
                          Room {r.roomNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sub-section switcher */}
        <div className="flex flex-wrap gap-2">
          {activeBooking && (
            <button
              type="button"
              onClick={() => setSectionTab('menu')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                sectionTab === 'menu'
                  ? 'bg-[#542B32] text-white'
                  : 'bg-white border border-[#E6DEC8] text-[#1C1917]'
              }`}
            >
              Order Room Service Menu ({menuItems.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setSectionTab('orders')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              sectionTab === 'orders' || !activeBooking
                ? 'bg-[#542B32] text-white'
                : 'bg-white border border-[#E6DEC8] text-[#1C1917]'
            }`}
          >
            My Room Service Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('bills')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              sectionTab === 'bills'
                ? 'bg-[#542B32] text-white'
                : 'bg-white border border-[#E6DEC8] text-[#1C1917]'
            }`}
          >
            Room Service Billing ({orders.length})
          </button>
        </div>

        {/* TAB 1: MENU + ORDER TRAY */}
        {activeBooking && sectionTab === 'menu' && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('ALL')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      activeCategory === 'ALL'
                        ? 'bg-[#542B32] text-white'
                        : 'bg-white border border-[#E6DEC8] text-[#57534E]'
                    }`}
                  >
                    All Categories ({menuItems.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => setActiveCategory(cat._id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        activeCategory === cat._id
                          ? 'bg-[#542B32] text-white'
                          : 'bg-white border border-[#E6DEC8] text-[#57534E]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64 shrink-0">
                  <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-2.5" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search dishes, cuisine..."
                    className="w-full pl-9 pr-3 py-2 text-xs border border-[#E6DEC8] rounded-lg bg-white"
                  />
                </div>
              </div>

              {loadingMenu ? (
                <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-sm text-[#57534E]">
                  Loading Room Service menu…
                </div>
              ) : !filteredItems.length ? (
                <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-sm text-[#57534E]">
                  No dishes are currently available in this category.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {filteredItems.map((dish) => {
                    const defOpt =
                      dish.servingOptions?.find((o) => o.isDefault) || dish.servingOptions?.[0];
                    return (
                      <article
                        key={dish._id}
                        className="rounded-2xl border border-[#E6DEC8] bg-white overflow-hidden shadow-sm flex flex-col justify-between"
                      >
                        <div>
                          {dish.imageUrl && (
                            <div className="aspect-[16/10] bg-[#FAF8F4]">
                              <SafeImage
                                src={resolveImage(dish.imageUrl)}
                                alt={dish.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="p-4 space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em]">
                              <span className="px-2 py-0.5 rounded-full border border-[#E6DEC8] bg-[#FAF8F4] text-[#542B32]">
                                {FOOD_LABELS[dish.foodType] || dish.foodType}
                              </span>
                              {dish.categoryId?.name && (
                                <span className="text-[#8A6A33]">{dish.categoryId.name}</span>
                              )}
                              {dish.isChefSpecial && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#542B32] text-white">
                                  <ChefHat className="w-3 h-3" /> Special
                                </span>
                              )}
                              {dish.isRecommended && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF8F4] border border-[#C4A46A] text-[#8A6A33]">
                                  <Sparkles className="w-3 h-3" /> Recommended
                                </span>
                              )}
                            </div>

                            <h3 className="font-serif text-lg text-[#1C1917]">{dish.name}</h3>
                            <p className="text-xs text-[#57534E]">
                              {dish.description || dish.shortDescription}
                            </p>

                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {(dish.servingOptions || []).map((opt) => (
                                <span
                                  key={opt._id || opt.name}
                                  className="px-2 py-0.5 rounded border border-[#E6DEC8] bg-[#FAF8F4] text-[11px]"
                                >
                                  {opt.name}: <strong className="font-mono">{formatINR(opt.price)}</strong>
                                </span>
                              ))}
                            </div>

                            {dish.customizationGroups?.length > 0 && (
                              <div className="text-[11px] text-[#8A6A33]">
                                Add-ons:{' '}
                                {dish.customizationGroups
                                  .flatMap((g) => g.options || [])
                                  .slice(0, 3)
                                  .map((o) =>
                                    Number(o.additionalPrice || 0) > 0
                                      ? `${o.name} (+${formatINR(o.additionalPrice)})`
                                      : o.name
                                  )
                                  .join(' · ')}
                              </div>
                            )}

                            <div className="text-[11px] text-[#78716C] space-y-0.5 pt-1">
                              {dish.cuisineType && <div>Cuisine: {dish.cuisineType}</div>}
                              {dish.preparationTimeMinutes ? (
                                <div>Prep Time: {dish.preparationTimeMinutes} min</div>
                              ) : null}
                              {dish.ingredients?.length > 0 && (
                                <div>Ingredients: {dish.ingredients.join(', ')}</div>
                              )}
                              {dish.allergens?.length > 0 && (
                                <div>Allergens: {dish.allergens.join(', ')}</div>
                              )}
                              {dish.availableFrom && dish.availableTo && (
                                <div>Schedule: {dish.availableFrom} – {dish.availableTo}</div>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="px-4 pb-4">
                          <button
                            type="button"
                            disabled={!activeBooking.withinOperatingHours}
                            onClick={() => openPicker(dish)}
                            className="w-full py-2 rounded-lg bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                          >
                            {activeBooking.withinOperatingHours
                              ? `Select Size & Add-ons (${defOpt ? formatINR(defOpt.price) : ''})`
                              : `Available ${rsSettings.startTime} – ${rsSettings.endTime}`}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cart & Checkout Review */}
            <form
              onSubmit={placeOrder}
              className="rounded-2xl border border-[#E6DEC8] bg-white p-5 h-fit sticky top-24 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#8A6A33] font-semibold">
                    Room Service Tray
                  </div>
                  <h2 className="font-serif text-xl text-[#1C1917]">
                    Room {currentRoomObj?.roomNumber || activeBooking.roomNumbers?.[0]}
                  </h2>
                </div>
                <ShoppingBag className="w-5 h-5 text-[#542B32]" />
              </div>

              {!cart.length ? (
                <div className="py-8 text-center text-xs text-[#57534E]">
                  Select dishes from the Room Service menu to customize serving sizes and add-ons.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[320px] overflow-y-auto">
                  {cart.map((line) => (
                    <div
                      key={line.key}
                      className="rounded-xl border border-[#F0ECE1] bg-[#FAF8F4] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#1C1917]">{line.name}</div>
                          <div className="text-[#57534E]">
                            {line.servingName} ({formatINR(line.unitPrice)})
                          </div>
                          {line.addons.length > 0 && (
                            <div className="text-[11px] text-[#8A6A33]">
                              + {line.addons.map((a) => `${a.name} (${formatINR(a.additionalPrice)})`).join(', ')}
                            </div>
                          )}
                          {line.specialInstructions && (
                            <div className="text-[11px] italic text-[#57534E]">
                              Note: {line.specialInstructions}
                            </div>
                          )}
                        </div>
                        <span className="font-mono font-semibold">{formatINR(line.lineEstimate)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.key, -1)}
                            className="p-1 rounded border border-[#E6DEC8] bg-white"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono w-5 text-center">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.key, 1)}
                            className="p-1 rounded border border-[#E6DEC8] bg-white"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateCartQty(line.key, -line.quantity)}
                          className="text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Order Preparation / Delivery Notes
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Extra cutlery, allergy alerts, knock gently..."
                  className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg"
                />
              </div>

              <div className="border-t border-[#E6DEC8] pt-3 space-y-1 text-xs">
                <div className="flex justify-between text-[#57534E]">
                  <span>Items &amp; Add-ons Subtotal</span>
                  <span className="font-mono">{formatINR(subtotalEstimate)}</span>
                </div>
                {Number(rsSettings.serviceChargeRate || 0) > 0 && (
                  <div className="flex justify-between text-[#57534E]">
                    <span>Service Charge ({rsSettings.serviceChargeRate}%)</span>
                    <span className="font-mono">{formatINR(serviceChargeEstimate)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#57534E]">
                  <span>Taxes (GST 18%)</span>
                  <span className="font-mono">{formatINR(taxEstimate)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#1C1917] pt-1">
                  <span>Final Total (Post to Room Folio)</span>
                  <span className="font-mono">{formatINR(totalEstimate)}</span>
                </div>
                {Number(rsSettings.minOrderAmount || 0) > 0 &&
                  subtotalEstimate > 0 &&
                  subtotalEstimate < Number(rsSettings.minOrderAmount) && (
                    <p className="text-[11px] text-rose-600">
                      Minimum order subtotal is {formatINR(rsSettings.minOrderAmount)}.
                    </p>
                  )}
              </div>

              <button
                type="submit"
                disabled={
                  placing ||
                  !cart.length ||
                  !activeBooking.withinOperatingHours ||
                  (Number(rsSettings.minOrderAmount || 0) > 0 &&
                    subtotalEstimate < Number(rsSettings.minOrderAmount))
                }
                className="w-full py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {placing ? 'Confirming Order…' : 'Confirm & Charge to Room Folio'}
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: ORDERS & VISUAL TIMELINE */}
        {(sectionTab === 'orders' || (!activeBooking && sectionTab === 'menu')) && (
          <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-[0.18em] text-[#8A6A33] font-semibold">
                  Live Status Tracking
                </div>
                <h2 className="font-serif text-2xl text-[#1C1917]">My Room Service Orders</h2>
              </div>
              <button
                type="button"
                onClick={loadBookingsAndOrders}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E6DEC8] rounded-lg text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            {!orders.length ? (
              <div className="py-8 text-center text-sm text-[#57534E]">
                No Room Service orders have been placed yet.
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const stepIdx = ORDER_STEPS.indexOf(order.status);
                  return (
                    <div
                      key={order._id}
                      className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F4] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="font-mono text-xs font-semibold text-[#542B32]">
                            {order.orderNumber} · Room {order.roomNumber}
                          </div>
                          <div className="text-xs text-[#57534E] flex items-center gap-2 mt-0.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{new Date(order.createdAt).toLocaleString()}</span>
                            <span>· Booking {order.bookingId?.bookingNumber || ''}</span>
                          </div>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="font-mono font-bold text-sm text-[#1C1917]">
                            {formatINR(order.totalAmount)}
                          </div>
                          <span className="inline-block rounded-full bg-white border border-[#E6DEC8] px-2.5 py-0.5 text-[11px] font-semibold text-[#542B32]">
                            {order.status.replaceAll('_', ' ')}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs text-[#1C1917] space-y-1">
                        {(order.items || []).map((item, idx) => (
                          <div key={`${item.menuItemId}-${idx}`}>
                            <strong>{item.quantity}x</strong> {item.name} ({item.servingName})
                            {item.addons?.length > 0 && (
                              <span className="text-[#8A6A33]">
                                {' '}
                                + {item.addons.map((a) => a.name).join(', ')}
                              </span>
                            )}{' '}
                            — <span className="font-mono">{formatINR(item.lineSubtotal)}</span>
                          </div>
                        ))}
                      </div>

                      {order.status !== 'CANCELLED' && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {ORDER_STEPS.map((st, idx) => (
                            <span
                              key={st}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                idx <= stepIdx
                                  ? 'bg-[#542B32] text-white'
                                  : 'bg-white border border-[#E6DEC8] text-[#78716C]'
                              }`}
                            >
                              {st.replaceAll('_', ' ')}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-[#E6DEC8]/70">
                        <span className="text-[11px] text-[#57534E]">
                          Bill: <strong className="font-mono">{order.billNumber || order.orderNumber}</strong> ·{' '}
                          {order.paymentStatus === 'CHARGED_TO_ROOM' ? 'Charged to Room Folio' : order.paymentStatus}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBillOrder(order)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#C4A46A] bg-white text-[#542B32] text-xs font-semibold cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" /> View Bill
                          </button>
                          {order.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => cancelOrder(order._id)}
                              className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: DEDICATED ROOM SERVICE BILLING SECTION */}
        {sectionTab === 'bills' && (
          <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6 space-y-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#8A6A33] font-semibold">
                Folio Statements &amp; GST Invoices
              </div>
              <h2 className="font-serif text-2xl text-[#1C1917]">Room Service Billing</h2>
              <p className="text-xs text-[#57534E] mt-1">
                All Room Service bills for your verified bookings. Charges post to your hotel folio and
                remain available after checkout.
              </p>
            </div>

            {!orders.length ? (
              <div className="py-8 text-center text-sm text-[#57534E]">
                No Room Service bills recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E6DEC8]">
                <table className="w-full min-w-[720px] text-xs">
                  <thead className="bg-[#FAF8F4] text-[10px] uppercase tracking-[0.1em] text-[#542B32] border-b border-[#E6DEC8]">
                    <tr>
                      <th className="py-3 px-4 text-left">Bill No.</th>
                      <th className="py-3 px-4 text-left">Order &amp; Stay</th>
                      <th className="py-3 px-4 text-left">Items</th>
                      <th className="py-3 px-4 text-right">Subtotal + Tax</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4 text-left">Folio Status</th>
                      <th className="py-3 px-4 text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0]">
                    {orders.map((order) => (
                      <tr key={order._id}>
                        <td className="py-3 px-4 font-mono font-semibold text-[#542B32]">
                          {order.billNumber || `RSB-${order.orderNumber}`}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-[#1C1917]">{order.orderNumber}</div>
                          <div className="text-[#57534E]">
                            Room {order.roomNumber} · {new Date(order.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#44403C]">
                          {(order.items || []).map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[#57534E]">
                          {formatINR(order.subtotal + (order.serviceChargeAmount || 0))} + {formatINR(order.taxAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#1C1917]">
                          {formatINR(order.totalAmount)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-[#FAF8F4] border border-[#E6DEC8] font-medium">
                            {order.status === 'CANCELLED'
                              ? 'Reversed / Cancelled'
                              : order.paymentStatus === 'CHARGED_TO_ROOM'
                                ? 'Charged to Folio'
                                : order.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedBillOrder(order)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#542B32] text-white font-semibold cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" /> Open Bill
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Dish Serving & Add-on Picker Modal */}
      <Modal
        open={Boolean(pickerItem)}
        onClose={() => setPickerItem(null)}
        title={pickerItem?.name || 'Customize Dish'}
        size="md"
      >
        {pickerItem && (
          <div className="space-y-4 text-sm">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#542B32] mb-2">
                Serving Size
              </div>
              <div className="space-y-1.5">
                {(pickerItem.servingOptions || [])
                  .filter((o) => o.isAvailable !== false)
                  .map((option) => (
                    <label
                      key={option._id || option.name}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                        String(pickerServingId) === String(option._id)
                          ? 'border-[#542B32] bg-[#FAF8F4]'
                          : 'border-[#E6DEC8]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <input
                          type="radio"
                          name="rsServing"
                          checked={String(pickerServingId) === String(option._id)}
                          onChange={() => setPickerServingId(option._id)}
                        />
                        {option.name}
                      </span>
                      <span className="font-mono font-semibold">{formatINR(option.price)}</span>
                    </label>
                  ))}
              </div>
            </div>

            {(pickerItem.customizationGroups || []).map((group) => (
              <div key={group._id || group.name}>
                <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#542B32] mb-1.5">
                  {group.name}{' '}
                  <span className="text-[11px] font-normal text-[#57534E]">
                    ({group.isRequired ? 'Required' : 'Optional'}, up to {group.maxSelections || 1})
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(group.options || [])
                    .filter((o) => o.isAvailable !== false)
                    .map((opt) => (
                      <label
                        key={opt._id}
                        className="flex items-center justify-between rounded-lg border border-[#E6E0D4] px-3 py-2 text-xs cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={pickerAddonIds.includes(opt._id)}
                            onChange={() => toggleAddon(group, opt._id)}
                          />
                          {opt.name}
                        </span>
                        <span className="font-mono text-[#542B32]">
                          {Number(opt.additionalPrice || 0) > 0
                            ? `+${formatINR(opt.additionalPrice)}`
                            : 'Included'}
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-3">
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={pickerQty}
                  onChange={(e) => setPickerQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Special Instructions
                </label>
                <input
                  value={pickerNotes}
                  onChange={(e) => setPickerNotes(e.target.value)}
                  placeholder="Optional preparation notes"
                  className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E6DEC8] pt-3">
              <button
                type="button"
                onClick={() => setPickerItem(null)}
                className="px-4 py-2 text-xs border border-[#E6DEC8] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={addDishToTray}
                className="px-5 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer"
              >
                Add to Room Service Tray
              </button>
            </div>
          </div>
        )}
      </Modal>

      <TaxInvoiceModal
        open={Boolean(selectedBillOrder)}
        onClose={() => setSelectedBillOrder(null)}
        invoice={selectedBillOrder ? buildOrderBillInvoice(selectedBillOrder) : null}
      />
    </div>
  );
}
