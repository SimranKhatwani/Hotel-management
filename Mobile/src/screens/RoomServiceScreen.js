import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChefHat, Lock, Minus, Plus, Receipt, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { hotelApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { hotelImages } from '../assets/hotelImages';
import { colors, radius, typography } from '../theme';
import CustomerShell from '../components/CustomerShell';
import { Button, Card, Field, HotelImage, Notice, Title } from '../components/ui';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const ORDER_STEPS = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED'];

export default function RoomServiceScreen({ navigation }) {
  const { session, liveEventCount } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sectionTab, setSectionTab] = useState('menu');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [cart, setCart] = useState([]);
  const [orderNotes, setOrderNotes] = useState('');

  const [pickerItem, setPickerItem] = useState(null);
  const [pickerServingId, setPickerServingId] = useState('');
  const [pickerAddonIds, setPickerAddonIds] = useState([]);
  const [pickerQty, setPickerQty] = useState(1);
  const [pickerNotes, setPickerNotes] = useState('');
  const [billModalOrder, setBillModalOrder] = useState(null);

  const loadBookingsAndOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [eligRes, ordRes] = await Promise.all([
        hotelApi.roomServiceEligibleBookings(),
        hotelApi.roomServiceOrders(),
      ]);
      const list = eligRes.bookings || [];
      setBookings(list);
      setOrders(ordRes.orders || []);
      const activeOnly = list.filter((b) => b.eligibleForRoomService);
      if (activeOnly.length) {
        setSelectedBookingId((prev) =>
          prev && activeOnly.some((b) => b._id === prev) ? prev : activeOnly[0]._id
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookingsAndOrders();
  }, [loadBookingsAndOrders, liveEventCount]);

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

  const targetPropertyId = activeBooking?.propertyId?._id || activeBooking?.propertyId || '';

  useEffect(() => {
    if (!targetPropertyId) {
      setCategories([]);
      setMenuItems([]);
      return;
    }
    hotelApi
      .hotelMenus(targetPropertyId, { roomServiceOnly: true })
      .then((res) => {
        setCategories(res.categories || []);
        setMenuItems(res.items || []);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [targetPropertyId, liveEventCount]);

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
    if (!serving) return;
    const chosenAddons = [];
    for (const group of pickerItem.customizationGroups || []) {
      const selected = (group.options || []).filter((o) => pickerAddonIds.includes(o._id));
      if (group.isRequired && selected.length < Number(group.minSelections || 1)) {
        setError(`Select required option under ${group.name}.`);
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
    const addonsPerUnit = chosenAddons.reduce((s, a) => s + a.additionalPrice, 0);
    const unitPlus = Number(serving.price || 0) + addonsPerUnit;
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
        addonsPerUnit,
        quantity: Number(pickerQty || 1),
        lineEstimate: unitPlus * Number(pickerQty || 1),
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
          const unitPlus = line.unitPrice + line.addonsPerUnit;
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
  const subtotalEstimate = cart.reduce((s, l) => s + l.lineEstimate, 0);
  const serviceChargeEstimate =
    Math.round(subtotalEstimate * (Number(rsSettings.serviceChargeRate || 0) / 100) * 100) / 100;
  const taxEstimate = Math.round((subtotalEstimate + serviceChargeEstimate) * 0.18 * 100) / 100;
  const totalEstimate = Math.round((subtotalEstimate + serviceChargeEstimate + taxEstimate) * 100) / 100;

  const placeOrder = async () => {
    if (!activeBooking || !cart.length) return;
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      const res = await hotelApi.createRoomServiceOrder({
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
        idempotencyKey: `mob-rs-${activeBooking._id}-${Date.now()}`,
      });
      setCart([]);
      setOrderNotes('');
      setMessage(`Order ${res?.order?.orderNumber || ''} confirmed and posted to your room folio.`);
      setSectionTab('orders');
      loadBookingsAndOrders().catch(() => {});
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      await hotelApi.cancelRoomServiceOrder(orderId, 'Cancelled by customer');
      setMessage('Room Service order cancelled and folio charge reversed.');
      await loadBookingsAndOrders();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const eligibleOnly = bookings.filter((b) => b.eligibleForRoomService);
  const currentRoomObj = activeBooking?.rooms?.find(
    (r) => String(r._id) === String(selectedRoomId)
  );

  return (
    <CustomerShell
      navigation={navigation}
      activeKey="room-service"
      title="Room Service"
      subtitle="In-Suite Dining, Tracking & Billing"
      showBack
    >
      <Title
        eyebrow="In-Suite Dining"
        subtitle={`Welcome back, ${session?.user?.name || 'Guest'}.`}
      >
        Room Service
      </Title>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice>{message}</Notice> : null}

      {/* Dashboard Card */}
      <Card>
        {loading && !bookings.length ? (
          <Text style={styles.muted}>Verifying check-in &amp; room allocation…</Text>
        ) : !eligibleOnly.length ? (
          <View style={{ gap: 8 }}>
            <View style={[styles.rowGap, { alignItems: 'center' }]}>
              <Lock size={16} color={colors.wine} />
              <Text style={styles.headingSmall}>
                {stayEndedBookings.length && !upcomingBookings.length
                  ? 'Your stay dates have ended.'
                  : 'Room Service will be available after you check in.'}
              </Text>
            </View>
            <Text style={styles.muted}>
              {stayEndedBookings.length && !upcomingBookings.length
                ? 'New Room Service orders are disabled after your booked check-out date passes. Please contact Front Desk to extend your stay.'
                : 'In-suite dining automatically unlocks once Front Desk checks you into an allocated room.'}
            </Text>
            {stayEndedBookings.map((b) => (
              <View key={b._id} style={styles.stayCard}>
                <Text style={styles.eyebrow}>
                  {b.bookingNumber} · Stay Ended
                </Text>
                <Text style={styles.lineTitle}>
                  {b.propertyId?.hotelName || b.propertyId?.name}
                  {b.roomNumbers?.length ? ` · Room ${b.roomNumbers.join(', ')}` : ''}
                </Text>
                <Text style={styles.muted}>
                  Booked Dates: {String(b.checkIn).slice(0, 10)} → {String(b.checkOut).slice(0, 10)}
                </Text>
              </View>
            ))}
            {upcomingBookings.map((b) => (
              <View key={b._id} style={styles.stayCard}>
                <Text style={styles.eyebrow}>{b.bookingNumber} · {b.bookingStatus}</Text>
                <Text style={styles.lineTitle}>{b.propertyId?.hotelName || b.propertyId?.name}</Text>
                <Text style={styles.muted}>
                  {String(b.checkIn).slice(0, 10)} → {String(b.checkOut).slice(0, 10)}
                </Text>
              </View>
            ))}
            {checkedOutBookings.length > 0 && !upcomingBookings.length && (
              <Text style={styles.muted}>
                Past stay checked out. New orders are disabled while previous orders &amp; bills stay below.
              </Text>
            )}
            <Button title="Explore Stays" compact onPress={() => navigation.navigate('Explore')} />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <View style={styles.dashGrid}>
              <View style={styles.dashCell}>
                <Text style={styles.eyebrow}>ROOM</Text>
                <Text style={styles.dashVal}>Room {currentRoomObj?.roomNumber || activeBooking.roomNumbers?.[0]}</Text>
                <Text style={styles.muted}>{activeBooking.propertyId?.hotelName || activeBooking.propertyId?.name}</Text>
              </View>
              <View style={styles.dashCell}>
                <Text style={styles.eyebrow}>STAY REF</Text>
                <Text style={styles.dashVal}>{activeBooking.bookingNumber}</Text>
                <Text style={styles.muted}>
                  {String(activeBooking.checkIn).slice(0, 10)} → {String(activeBooking.checkOut).slice(0, 10)}
                </Text>
              </View>
              <View style={styles.dashCell}>
                <Text style={styles.eyebrow}>ORDERS</Text>
                <Text style={styles.dashVal}>{activeOrders.length} Active · {previousOrders.length} Past</Text>
                <Text style={styles.muted}>Hours: {rsSettings.startTime}–{rsSettings.endTime}</Text>
              </View>
              <View style={styles.dashCell}>
                <Text style={styles.eyebrow}>RS CHARGES</Text>
                <Text style={[styles.dashVal, { color: colors.wine }]}>
                  {money(activeBooking.folioSummary?.roomServiceChargesTotal || 0)}
                </Text>
                <Text style={styles.muted}>Folio Due: {money(activeBooking.folioSummary?.balanceDue || 0)}</Text>
              </View>
            </View>

            {eligibleOnly.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.rowGap}>
                  {eligibleOnly.map((b) => {
                    const active = b._id === selectedBookingId;
                    return (
                      <Pressable
                        key={b._id}
                        onPress={() => setSelectedBookingId(b._id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {b.propertyId?.hotelName || b.propertyId?.name} ({b.bookingNumber})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </View>
        )}
      </Card>

      {/* Sub-navigation */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        <View style={styles.rowGap}>
          {activeBooking && (
            <Pressable
              onPress={() => setSectionTab('menu')}
              style={[styles.chip, sectionTab === 'menu' && styles.chipActive]}
            >
              <Text style={[styles.chipText, sectionTab === 'menu' && styles.chipTextActive]}>
                Menu ({menuItems.length})
              </Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => setSectionTab('orders')}
            style={[styles.chip, (sectionTab === 'orders' || !activeBooking) && styles.chipActive]}
          >
            <Text style={[styles.chipText, (sectionTab === 'orders' || !activeBooking) && styles.chipTextActive]}>
              My Orders ({orders.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSectionTab('bills')}
            style={[styles.chip, sectionTab === 'bills' && styles.chipActive]}
          >
            <Text style={[styles.chipText, sectionTab === 'bills' && styles.chipTextActive]}>
              Billing ({orders.length})
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* MENU TAB */}
      {activeBooking && sectionTab === 'menu' && (
        <>
          <Field
            label="Search Menu"
            value={search}
            onChangeText={setSearch}
            placeholder="Search dish, cuisine..."
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={styles.rowGap}>
              <Pressable
                onPress={() => setActiveCategory('ALL')}
                style={[styles.chip, activeCategory === 'ALL' && styles.chipActive]}
              >
                <Text style={[styles.chipText, activeCategory === 'ALL' && styles.chipTextActive]}>
                  All ({menuItems.length})
                </Text>
              </Pressable>
              {categories.map((cat) => (
                <Pressable
                  key={cat._id}
                  onPress={() => setActiveCategory(cat._id)}
                  style={[styles.chip, activeCategory === cat._id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, activeCategory === cat._id && styles.chipTextActive]}>
                    {cat.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {!filteredItems.length ? (
            <Notice>No Room Service dishes available right now.</Notice>
          ) : (
            filteredItems.map((dish) => {
              const defOpt = dish.servingOptions?.find((o) => o.isDefault) || dish.servingOptions?.[0];
              return (
                <Card key={dish._id} style={{ padding: 0, overflow: 'hidden', marginBottom: 10 }}>
                  {!!dish.imageUrl && (
                    <HotelImage uri={dish.imageUrl || hotelImages.dining} style={styles.dishImg} fallback={dish.name} />
                  )}
                  <View style={{ padding: 14 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.eyebrow}>
                        {String(dish.foodType || 'VEG').replaceAll('_', ' ')}
                        {dish.categoryId?.name ? ` · ${dish.categoryId.name}` : ''}
                      </Text>
                      {dish.isChefSpecial && (
                        <View style={styles.specialBadge}>
                          <ChefHat size={11} color={colors.white} />
                          <Text style={styles.specialText}>CHEF&apos;S SPECIAL</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.headingSmall}>{dish.name}</Text>
                    {!!(dish.description || dish.shortDescription) && (
                      <Text style={styles.muted}>{dish.description || dish.shortDescription}</Text>
                    )}
                    <View style={[styles.rowGap, { flexWrap: 'wrap', marginTop: 8 }]}>
                      {(dish.servingOptions || []).map((o) => (
                        <View key={o._id || o.name} style={styles.priceBadge}>
                          <Text style={styles.priceBadgeText}>
                            {o.name}: {money(o.price)}
                          </Text>
                        </View>
                      ))}
                    </View>
                    {(dish.ingredients?.length > 0 || dish.allergens?.length > 0 || dish.preparationTimeMinutes) && (
                      <Text style={[styles.muted, { marginTop: 6 }]}>
                        {[
                          dish.preparationTimeMinutes ? `${dish.preparationTimeMinutes} min` : '',
                          dish.ingredients?.length ? `Ingredients: ${dish.ingredients.join(', ')}` : '',
                          dish.allergens?.length ? `Allergens: ${dish.allergens.join(', ')}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    )}
                    <View style={{ marginTop: 10 }}>
                      <Button
                        title={
                          activeBooking.withinOperatingHours
                            ? `Select Size & Add-ons (${defOpt ? money(defOpt.price) : ''})`
                            : `Available ${rsSettings.startTime}–${rsSettings.endTime}`
                        }
                        compact
                        disabled={!activeBooking.withinOperatingHours}
                        onPress={() => openPicker(dish)}
                      />
                    </View>
                  </View>
                </Card>
              );
            })
          )}

          {/* Tray Card */}
          <Card>
            <View style={styles.rowBetween}>
              <Text style={styles.headingSmall}>Your Room Service Tray</Text>
              <ShoppingBag size={18} color={colors.wine} />
            </View>
            {!cart.length ? (
              <Text style={styles.muted}>Add dishes above to place an in-room dining order.</Text>
            ) : (
              <View style={{ gap: 10, marginTop: 10 }}>
                {cart.map((line) => (
                  <View key={line.key} style={styles.trayLine}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lineTitle}>{line.name} ({line.servingName})</Text>
                      {line.addons.length > 0 && (
                        <Text style={styles.addonText}>
                          + {line.addons.map((a) => `${a.name} (+${money(a.additionalPrice)})`).join(', ')}
                        </Text>
                      )}
                      <View style={[styles.rowGap, { marginTop: 6, alignItems: 'center' }]}>
                        <Pressable onPress={() => updateCartQty(line.key, -1)} style={styles.qtyBtn}>
                          <Minus size={12} color={colors.ink} />
                        </Pressable>
                        <Text style={{ fontWeight: '700', minWidth: 20, textAlign: 'center' }}>{line.quantity}</Text>
                        <Pressable onPress={() => updateCartQty(line.key, 1)} style={styles.qtyBtn}>
                          <Plus size={12} color={colors.ink} />
                        </Pressable>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
                      <Text style={styles.linePrice}>{money(line.lineEstimate)}</Text>
                      <Pressable onPress={() => updateCartQty(line.key, -line.quantity)}>
                        <Trash2 size={15} color="#B91C1C" />
                      </Pressable>
                    </View>
                  </View>
                ))}
                <Field
                  label="Delivery / Kitchen Instructions"
                  value={orderNotes}
                  onChangeText={setOrderNotes}
                  placeholder="Cutlery, spice notes..."
                />
                <View style={styles.totalBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.muted}>Subtotal</Text>
                    <Text>{money(subtotalEstimate)}</Text>
                  </View>
                  {Number(rsSettings.serviceChargeRate || 0) > 0 && (
                    <View style={styles.rowBetween}>
                      <Text style={styles.muted}>Service Charge ({rsSettings.serviceChargeRate}%)</Text>
                      <Text>{money(serviceChargeEstimate)}</Text>
                    </View>
                  )}
                  <View style={styles.rowBetween}>
                    <Text style={styles.muted}>GST (18%)</Text>
                    <Text>{money(taxEstimate)}</Text>
                  </View>
                  <View style={[styles.rowBetween, { marginTop: 6 }]}>
                    <Text style={styles.headingSmall}>Final Total</Text>
                    <Text style={[styles.headingSmall, { color: colors.wine }]}>{money(totalEstimate)}</Text>
                  </View>
                </View>
                <Button
                  title={submitting ? 'Confirming Order…' : 'Confirm & Charge to Folio'}
                  onPress={placeOrder}
                  busy={submitting}
                  disabled={
                    !activeBooking.withinOperatingHours ||
                    (Number(rsSettings.minOrderAmount || 0) > 0 && subtotalEstimate < Number(rsSettings.minOrderAmount))
                  }
                />
              </View>
            )}
          </Card>
        </>
      )}

      {/* ORDERS TAB */}
      {(sectionTab === 'orders' || (!activeBooking && sectionTab === 'menu')) && (
        <>
          <View style={[styles.rowBetween, { marginBottom: 10 }]}>
            <Title eyebrow="Order History" subtitle="Real-time kitchen & delivery progress.">
              My Room Service Orders
            </Title>
            <Pressable onPress={loadBookingsAndOrders} style={styles.refreshBtn}>
              <RefreshCw size={14} color={colors.wine} />
            </Pressable>
          </View>
          {!orders.length ? (
            <Notice>No Room Service orders placed yet.</Notice>
          ) : (
            orders.map((order) => {
              const stepIdx = ORDER_STEPS.indexOf(order.status);
              return (
                <Card key={order._id}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.eyebrow}>{order.orderNumber} · ROOM {order.roomNumber}</Text>
                    <Text style={styles.statusPill}>{String(order.status).replaceAll('_', ' ')}</Text>
                  </View>
                  <Text style={styles.headingSmall}>{money(order.totalAmount)}</Text>
                  <Text style={styles.muted}>
                    {new Date(order.createdAt).toLocaleString()} · Booking {order.bookingId?.bookingNumber || ''}
                  </Text>
                  <View style={{ marginTop: 8, gap: 4 }}>
                    {(order.items || []).map((item, idx) => (
                      <Text key={`${item.menuItemId}-${idx}`} style={{ fontSize: 12, color: colors.ink }}>
                        {item.quantity}x {item.name} ({item.servingName}) · {money(item.lineSubtotal)}
                      </Text>
                    ))}
                  </View>
                  {order.status !== 'CANCELLED' && (
                    <View style={[styles.rowGap, { flexWrap: 'wrap', marginTop: 10 }]}>
                      {ORDER_STEPS.map((st, idx) => (
                        <Text key={st} style={[styles.stepPill, idx <= stepIdx ? styles.stepPillDone : undefined]}>
                          {st.replaceAll('_', ' ')}
                        </Text>
                      ))}
                    </View>
                  )}
                  <View style={[styles.rowGap, { marginTop: 10 }]}>
                    <Button title="View Bill" compact secondary onPress={() => setBillModalOrder(order)} />
                    {order.status === 'PENDING' && (
                      <Button title="Cancel Order" compact secondary onPress={() => cancelOrder(order._id)} />
                    )}
                  </View>
                </Card>
              );
            })
          )}
        </>
      )}

      {/* BILLING TAB */}
      {sectionTab === 'bills' && (
        <>
          <Title eyebrow="Folio Statements" subtitle="Bills for all your Room Service orders.">
            Room Service Billing
          </Title>
          {!orders.length ? (
            <Notice>No Room Service bills recorded yet.</Notice>
          ) : (
            orders.map((order) => (
              <Card key={order._id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.eyebrow}>{order.billNumber || `RSB-${order.orderNumber}`}</Text>
                  <Text style={styles.statusPill}>
                    {order.status === 'CANCELLED' ? 'REVERSED' : order.paymentStatus.replaceAll('_', ' ')}
                  </Text>
                </View>
                <Text style={styles.headingSmall}>{money(order.totalAmount)}</Text>
                <Text style={styles.muted}>
                  Order {order.orderNumber} · Room {order.roomNumber} · {new Date(order.createdAt).toLocaleDateString()}
                </Text>
                <View style={{ marginTop: 10 }}>
                  <Button title="View Bill Breakdown" compact onPress={() => setBillModalOrder(order)} />
                </View>
              </Card>
            ))
          )}
        </>
      )}

      {/* Serving & Customization Picker Modal */}
      <Modal visible={Boolean(pickerItem)} transparent animationType="slide" onRequestClose={() => setPickerItem(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Title eyebrow="Customize Dish">{pickerItem?.name}</Title>
              <Text style={styles.eyebrow}>SELECT SERVING SIZE</Text>
              <View style={{ gap: 6, marginTop: 6, marginBottom: 12 }}>
                {(pickerItem?.servingOptions || [])
                  .filter((o) => o.isAvailable !== false)
                  .map((opt) => {
                    const active = String(pickerServingId) === String(opt._id);
                    return (
                      <Pressable
                        key={opt._id || opt.name}
                        onPress={() => setPickerServingId(opt._id)}
                        style={[styles.optionRow, active && styles.optionRowActive]}
                      >
                        <Text style={{ fontWeight: '600', color: colors.ink }}>{opt.name}</Text>
                        <Text style={{ fontWeight: '700', color: colors.wine }}>{money(opt.price)}</Text>
                      </Pressable>
                    );
                  })}
              </View>

              {(pickerItem?.customizationGroups || []).map((group) => (
                <View key={group._id || group.name} style={{ marginBottom: 12 }}>
                  <Text style={styles.eyebrow}>
                    {String(group.name || '').toUpperCase()} ({group.isRequired ? 'REQUIRED' : 'OPTIONAL'})
                  </Text>
                  <View style={{ gap: 6, marginTop: 6 }}>
                    {(group.options || [])
                      .filter((o) => o.isAvailable !== false)
                      .map((opt) => {
                        const checked = pickerAddonIds.includes(opt._id);
                        return (
                          <Pressable
                            key={opt._id}
                            onPress={() => toggleAddon(group, opt._id)}
                            style={[styles.optionRow, checked && styles.optionRowActive]}
                          >
                            <Text style={{ color: colors.ink }}>{opt.name}</Text>
                            <Text style={{ color: colors.brass, fontWeight: '700' }}>
                              {Number(opt.additionalPrice || 0) > 0 ? `+${money(opt.additionalPrice)}` : 'Included'}
                            </Text>
                          </Pressable>
                        );
                      })}
                  </View>
                </View>
              ))}

              <Field
                label="Quantity"
                value={String(pickerQty)}
                onChangeText={(v) => setPickerQty(Math.max(1, Number(v.replace(/\D/g, '')) || 1))}
                keyboardType="number-pad"
              />
              <Field
                label="Special Instructions"
                value={pickerNotes}
                onChangeText={setPickerNotes}
                placeholder="Optional preparation notes"
              />
              <Button title="Add to Room Service Tray" onPress={addDishToTray} />
              <Button title="Cancel" secondary onPress={() => setPickerItem(null)} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Room Service Bill Detail Modal */}
      <Modal visible={Boolean(billModalOrder)} transparent animationType="slide" onRequestClose={() => setBillModalOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {billModalOrder && (
              <ScrollView>
                <Title eyebrow="Tax Bill & Folio Charge">
                  {billModalOrder.billNumber || billModalOrder.orderNumber}
                </Title>
                <Text style={styles.muted}>
                  {billModalOrder.propertyId?.hotelName || billModalOrder.propertyId?.name}
                  {billModalOrder.propertyId?.GSTIN ? ` · GSTIN: ${billModalOrder.propertyId.GSTIN}` : ''}
                </Text>
                <Text style={styles.muted}>
                  Order {billModalOrder.orderNumber} · Room {billModalOrder.roomNumber} · Booking {billModalOrder.bookingId?.bookingNumber || ''}
                </Text>
                <View style={{ marginVertical: 12, gap: 6 }}>
                  {(billModalOrder.items || []).map((item, idx) => (
                    <View key={`${item.menuItemId}-${idx}`} style={styles.rowBetween}>
                      <Text style={{ flex: 1, fontSize: 12 }}>
                        {item.quantity}x {item.name} ({item.servingName})
                      </Text>
                      <Text style={{ fontWeight: '700', fontSize: 12 }}>{money(item.lineSubtotal)}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.totalBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.muted}>Subtotal</Text>
                    <Text>{money(billModalOrder.subtotal)}</Text>
                  </View>
                  {Number(billModalOrder.serviceChargeAmount || 0) > 0 && (
                    <View style={styles.rowBetween}>
                      <Text style={styles.muted}>Service Charge ({billModalOrder.serviceChargeRate}%)</Text>
                      <Text>{money(billModalOrder.serviceChargeAmount)}</Text>
                    </View>
                  )}
                  <View style={styles.rowBetween}>
                    <Text style={styles.muted}>GST ({Math.round((billModalOrder.taxRate || 0.18) * 100)}%)</Text>
                    <Text>{money(billModalOrder.taxAmount)}</Text>
                  </View>
                  <View style={[styles.rowBetween, { marginTop: 6 }]}>
                    <Text style={styles.headingSmall}>Total</Text>
                    <Text style={[styles.headingSmall, { color: colors.wine }]}>{money(billModalOrder.totalAmount)}</Text>
                  </View>
                </View>
                <View style={{ marginTop: 12 }}>
                  <Button title="Close" onPress={() => setBillModalOrder(null)} />
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </CustomerShell>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2, color: colors.brass },
  headingSmall: { fontFamily: typography.display, fontSize: 19, color: colors.ink },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 17, marginTop: 2 },
  rowGap: { flexDirection: 'row', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stayCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    padding: 10,
  },
  dashGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dashCell: {
    width: '48%',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    padding: 10,
  },
  dashVal: { fontFamily: typography.display, fontSize: 16, color: colors.ink, marginTop: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  chipActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.ink },
  chipTextActive: { color: colors.white },
  dishImg: { width: '100%', height: 150 },
  specialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.wine,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  specialText: { fontSize: 9, fontWeight: '700', color: colors.white },
  priceBadge: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  priceBadgeText: { fontSize: 11, fontWeight: '600', color: colors.wine },
  trayLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.paper,
    borderRadius: radius.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  lineTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  addonText: { fontSize: 11, color: colors.brass, marginTop: 2 },
  linePrice: { fontSize: 13, fontWeight: '700', color: colors.wine },
  qtyBtn: {
    padding: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  totalBox: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 4 },
  statusPill: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.wine,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stepPill: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.muted,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  stepPillDone: { backgroundColor: colors.wine, borderColor: colors.wine, color: colors.white },
  refreshBtn: {
    padding: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 18,
    maxHeight: '85%',
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  optionRowActive: { borderColor: colors.wine, backgroundColor: '#FAF2F3' },
});
