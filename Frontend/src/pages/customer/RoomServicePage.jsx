import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import {
  BedDouble,
  CheckCircle2,
  ChefHat,
  Clock,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import SafeImage from '../../components/common/SafeImage';
import { Modal } from '../../components/common/Modal';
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

export default function RoomServicePage() {
  const { auth, showToast, loadCustomerData } = useHotelSaaS();
  const { hotel } = useOutletContext();
  const location = useLocation();

  const [eligibleBookings, setEligibleBookings] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [orders, setOrders] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [search, setSearch] = useState('');

  const [cart, setCart] = useState([]);
  const [orderNotes, setOrderNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  const [pickerItem, setPickerItem] = useState(null);
  const [pickerServingId, setPickerServingId] = useState('');
  const [pickerAddonIds, setPickerAddonIds] = useState([]);
  const [pickerQty, setPickerQty] = useState(1);
  const [pickerNotes, setPickerNotes] = useState('');

  const loadBookingsAndOrders = useCallback(async () => {
    if (!auth.customerUser) return;
    setLoadingBookings(true);
    try {
      const [eligRes, ordersRes] = await Promise.all([
        customerApi.getRoomServiceEligibleBookings(),
        customerApi.getRoomServiceOrders(),
      ]);
      const list = eligRes.bookings || [];
      setEligibleBookings(list);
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
    () =>
      eligibleBookings.find((b) => b._id === selectedBookingId && b.eligibleForRoomService) ||
      null,
    [eligibleBookings, selectedBookingId]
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
    activeBooking?.propertyId?._id || activeBooking?.propertyId || hotel?.id || '';

  const loadRoomServiceMenu = useCallback(async () => {
    if (!targetPropertyId) return;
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
      return `${item.name} ${item.shortDescription || ''} ${item.cuisineType || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [menuItems, activeCategory, search]);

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
      showToast('Select a serving option.', 'error');
      return;
    }
    const chosenAddons = [];
    for (const group of pickerItem.customizationGroups || []) {
      const selected = (group.options || []).filter((o) => pickerAddonIds.includes(o._id));
      if (group.required && selected.length < Number(group.minSelections || 1)) {
        showToast(`Please select required option under ${group.title}.`, 'error');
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
    const unitTotal =
      Number(serving.price || 0) +
      chosenAddons.reduce((sum, a) => sum + a.additionalPrice, 0);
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
          const unitPlus =
            line.unitPrice + line.addons.reduce((s, a) => s + a.additionalPrice, 0);
          return { ...line, quantity: nextQty, lineEstimate: unitPlus * nextQty };
        })
        .filter(Boolean)
    );
  };

  const subtotalEstimate = cart.reduce((sum, l) => sum + l.lineEstimate, 0);
  const taxEstimate = Math.round(subtotalEstimate * 0.05 * 100) / 100;
  const totalEstimate = subtotalEstimate + taxEstimate;

  const placeOrder = async (e) => {
    e.preventDefault();
    if (!activeBooking) {
      showToast('Room Service requires an active Checked-In stay with an assigned suite.', 'error');
      return;
    }
    if (!cart.length) {
      showToast('Add dishes to your tray first.', 'error');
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
      showToast(`Room Service order ${res?.order?.orderNumber || ''} confirmed and added to your folio.`);
      await Promise.all([loadBookingsAndOrders(), loadCustomerData()]);
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to place Room Service order.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      await customerApi.cancelRoomServiceOrder(orderId, 'Cancelled by guest');
      showToast('Room Service order cancelled & folio reversed.');
      await Promise.all([loadBookingsAndOrders(), loadCustomerData()]);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel order.', 'error');
    }
  };

  if (!auth.customerUser) {
    return (
      <div className="bg-[#FBF9F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center space-y-4 shadow-sm">
            <BedDouble className="w-10 h-10 text-[#542B32] mx-auto" />
            <h1 className="font-serif text-3xl text-[#1C1917]">In-Suite Room Service</h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Sign in with your guest account to verify your checked-in suite, browse our Room Service
              menu, and order directly to your guest folio.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                to={`/auth/login?redirect=${encodeURIComponent(location.pathname)}`}
                className="px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
              >
                Sign In to Order Room Service
              </Link>
              <Link
                to="/dining"
                className="px-5 py-2.5 border border-[#E6DEC8] text-xs font-semibold text-[#1C1917] rounded-lg"
              >
                Browse Restaurant Menus
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const eligibleOnly = eligibleBookings.filter((b) => b.eligibleForRoomService);

  return (
    <div className="bg-[#FBF9F5] py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E6DEC8] pb-6">
          <div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-[#8A6A33] font-semibold">
              Private In-Suite Culinary Service
            </div>
            <h1 className="font-serif text-4xl text-[#1C1917] mt-1">Room Service</h1>
            <p className="text-sm text-[#57534E] mt-1">
              Available exclusively for guests currently checked into an allocated suite. Charges post
              directly to your room folio.
            </p>
          </div>
          <Link
            to="/dining"
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#E6DEC8] bg-white rounded-lg text-xs font-semibold text-[#542B32]"
          >
            <Utensils className="w-4 h-4" /> View Dining, High Tea &amp; Poolside Menus
          </Link>
        </div>

        {/* Active Stay Verification Banner */}
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 space-y-3">
          {loadingBookings ? (
            <div className="text-sm text-[#57534E]">Verifying your active hotel stays...</div>
          ) : !eligibleOnly.length ? (
            <div className="space-y-2">
              <div className="font-semibold text-sm text-[#542B32]">
                No Checked-In Suite Found for Room Service
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Room Service ordering unlocks automatically once Front Desk completes check-in and assigns
                your room. You can still browse our restaurant menus below or reserve a table.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to="/account"
                  className="px-4 py-2 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
                >
                  Check My Bookings
                </Link>
                <Link
                  to="/dining"
                  className="px-4 py-2 border border-[#E6DEC8] text-xs font-semibold rounded-lg"
                >
                  Reserve Dining Table
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#542B32] mb-1">
                  Active Checked-In Stay *
                </label>
                <select
                  value={selectedBookingId}
                  onChange={(e) => setSelectedBookingId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg bg-[#FAF8F4]"
                >
                  {eligibleOnly.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.propertyId?.hotelName || b.propertyId?.name} · Ref {b.bookingNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#542B32] mb-1">
                  Deliver to Allocated Room *
                </label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg bg-[#FAF8F4]"
                >
                  {(activeBooking?.rooms || []).map((r) => (
                    <option key={r._id} value={r._id}>
                      Suite / Room {r.roomNumber}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Menu + Tray */}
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
                  All Dishes ({menuItems.length})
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
              <div className="relative sm:w-60">
                <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-2.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search room service..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#E6DEC8] rounded-lg bg-white"
                />
              </div>
            </div>

            {loadingMenu ? (
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-sm text-[#57534E]">
                Loading Room Service menu...
              </div>
            ) : !filteredItems.length ? (
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-sm text-[#57534E]">
                No Room Service dishes are currently available for this property.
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
                          <div className="aspect-[16/10] bg-[#FAF8F4] relative">
                            <SafeImage
                              src={resolveImage(dish.imageUrl)}
                              alt={dish.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#8A6A33] uppercase tracking-[0.1em]">
                              {dish.foodType.replaceAll('_', ' ')}
                            </span>
                            {dish.isChefSpecial && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#542B32] text-white text-[10px]">
                                <ChefHat className="w-3 h-3" /> Chef&apos;s Special
                              </span>
                            )}
                          </div>
                          <h3 className="font-serif text-lg text-[#1C1917]">{dish.name}</h3>
                          <p className="text-xs text-[#57534E] line-clamp-2">
                            {dish.shortDescription || dish.description}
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
                        </div>
                      </div>
                      <div className="px-4 pb-4">
                        <button
                          type="button"
                          disabled={!activeBooking}
                          onClick={() => openPicker(dish)}
                          className="w-full py-2 rounded-lg bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          {activeBooking
                            ? `Select Options (${defOpt ? formatINR(defOpt.price) : ''})`
                            : 'Check-In Required to Order'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Room Service Tray */}
          <form
            onSubmit={placeOrder}
            className="rounded-2xl border border-[#E6DEC8] bg-white p-5 h-fit sticky top-24 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] text-[#8A6A33] font-semibold">
                  Your In-Room Tray
                </div>
                <h2 className="font-serif text-xl text-[#1C1917]">
                  {activeBooking
                    ? `Suite ${(activeBooking.rooms || []).find((r) => String(r._id) === String(selectedRoomId))?.roomNumber || ''}`
                    : 'Not Checked In'}
                </h2>
              </div>
              <ShoppingBag className="w-5 h-5 text-[#542B32]" />
            </div>

            {!cart.length ? (
              <div className="py-8 text-center text-xs text-[#57534E]">
                Add dishes from the Room Service menu to build your order.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto">
                {cart.map((line) => (
                  <div
                    key={line.key}
                    className="rounded-xl border border-[#F0ECE1] bg-[#FAF8F4] p-3 text-xs space-y-1.5"
                  >
                    <div className="flex justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#1C1917]">{line.name}</div>
                        <div className="text-[#57534E]">{line.servingName}</div>
                        {line.addons.length > 0 && (
                          <div className="text-[11px] text-[#8A6A33]">
                            + {line.addons.map((a) => a.name).join(', ')}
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
                Dietary / Delivery Instructions
              </label>
              <textarea
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Extra cutlery, allergy notes, knock lightly..."
                className="w-full px-3 py-2 text-xs border border-[#E6DEC8] rounded-lg"
              />
            </div>

            <div className="border-t border-[#E6DEC8] pt-3 space-y-1 text-xs">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="font-mono">{formatINR(subtotalEstimate)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>GST (5%)</span>
                <span className="font-mono">{formatINR(taxEstimate)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#1C1917] pt-1">
                <span>Folio Total</span>
                <span className="font-mono">{formatINR(totalEstimate)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={placing || !activeBooking || !cart.length}
              className="w-full py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {placing ? 'Placing Room Service Order...' : 'Place Room Service Order'}
            </button>
          </form>
        </div>

        {/* Live Room Service Order History & Status Tracker */}
        <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#8A6A33] font-semibold">
                Order Tracking &amp; History
              </div>
              <h2 className="font-serif text-2xl text-[#1C1917]">My Room Service Orders</h2>
            </div>
            <button
              type="button"
              onClick={loadBookingsAndOrders}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E6DEC8] rounded-lg text-xs font-semibold text-[#1C1917] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {!orders.length ? (
            <div className="py-8 text-center text-sm text-[#57534E]">
              You have not placed any Room Service orders yet.
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const currentStepIdx = ORDER_STEPS.indexOf(order.status);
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
                          <strong>{item.quantity}x</strong> {item.name} ({item.servingName}) —{' '}
                          <span className="font-mono">{formatINR(item.lineSubtotal)}</span>
                        </div>
                      ))}
                    </div>

                    {order.status !== 'CANCELLED' && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {ORDER_STEPS.map((st, idx) => (
                          <span
                            key={st}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              idx <= currentStepIdx
                                ? 'bg-[#542B32] text-white'
                                : 'bg-white border border-[#E6DEC8] text-[#78716C]'
                            }`}
                          >
                            {st.replaceAll('_', ' ')}
                          </span>
                        ))}
                      </div>
                    )}

                    {order.status === 'PENDING' && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => cancelOrder(order._id)}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                        >
                          Cancel Pending Order
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Dish Serving & Add-on Picker Modal */}
      <Modal
        open={Boolean(pickerItem)}
        onClose={() => setPickerItem(null)}
        title={pickerItem?.name || 'Customize Dish'}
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
              <div key={group._id || group.title}>
                <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#542B32] mb-1.5">
                  {group.title}{' '}
                  <span className="text-[11px] font-normal text-[#57534E]">
                    ({group.required ? 'Required' : 'Optional'}, up to {group.maxSelections || 1})
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(group.options || [])
                    .filter((o) => o.isAvailable !== false)
                    .map((opt) => (
                      <label
                        key={opt._id}
                        className="flex items-center justify-between rounded-lg border border-[#E6DEC8] px-3 py-2 text-xs cursor-pointer"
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
    </div>
  );
}
