import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BedDouble, ChefHat, Minus, Plus, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react-native';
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
  const { liveEventCount } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [activeCategory, setActiveCategory] = useState('ALL');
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

  const filteredItems = useMemo(
    () =>
      menuItems.filter((item) => {
        const catId = item.categoryId?._id || item.categoryId;
        return activeCategory === 'ALL' || catId === activeCategory;
      }),
    [menuItems, activeCategory]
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
      if (group.required && selected.length < Number(group.minSelections || 1)) {
        setError(`Select required option under ${group.title}.`);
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
    const unitPlus =
      Number(serving.price || 0) +
      chosenAddons.reduce((s, a) => s + a.additionalPrice, 0);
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
          const unitPlus = line.unitPrice + line.addons.reduce((s, a) => s + a.additionalPrice, 0);
          return { ...line, quantity: nextQty, lineEstimate: unitPlus * nextQty };
        })
        .filter(Boolean)
    );
  };

  const subtotalEstimate = cart.reduce((s, l) => s + l.lineEstimate, 0);
  const taxEstimate = Math.round(subtotalEstimate * 0.05 * 100) / 100;
  const totalEstimate = subtotalEstimate + taxEstimate;

  const placeOrder = async () => {
    if (!activeBooking) return;
    if (!cart.length) return;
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
      setMessage(`Order ${res?.order?.orderNumber || ''} submitted & posted to your room folio.`);
      await loadBookingsAndOrders();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      await hotelApi.cancelRoomServiceOrder(orderId, 'Cancelled by customer');
      setMessage('Room Service order cancelled & folio reversed.');
      await loadBookingsAndOrders();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const eligibleOnly = bookings.filter((b) => b.eligibleForRoomService);

  return (
    <CustomerShell
      navigation={navigation}
      activeKey="room-service"
      title="Room Service"
      subtitle="In-Suite Dining & Tracking"
      showBack
    >
      <Title eyebrow="In-Suite Dining" subtitle="Available exclusively during an active checked-in stay.">
        Room Service
      </Title>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice>{message}</Notice> : null}

      <Card>
        {loading && !bookings.length ? (
          <Text style={styles.muted}>Verifying active stays…</Text>
        ) : !eligibleOnly.length ? (
          <View>
            <Text style={styles.headingSmall}>No Checked-In Suite Active</Text>
            <Text style={styles.muted}>
              Room Service unlocks automatically once Front Desk checks you into an assigned suite. You can still browse restaurant menus and reserve tables in any property.
            </Text>
            <View style={{ marginTop: 10 }}>
              <Button title="Explore Hotels & Dining" compact onPress={() => navigation.navigate('Explore')} />
            </View>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={styles.eyebrow}>ACTIVE STAY &amp; ROOM</Text>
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
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.rowGap}>
                {(activeBooking?.rooms || []).map((r) => {
                  const active = String(r._id) === String(selectedRoomId);
                  return (
                    <Pressable
                      key={r._id}
                      onPress={() => setSelectedRoomId(String(r._id))}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        Suite / Room {r.roomNumber}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}
      </Card>

      {activeBooking && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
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
            <Notice>No Room Service dishes available in this category yet.</Notice>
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
                      <Text style={styles.eyebrow}>{String(dish.foodType || 'VEG').replaceAll('_', ' ')}</Text>
                      {dish.isChefSpecial && (
                        <View style={styles.specialBadge}>
                          <ChefHat size={11} color={colors.white} />
                          <Text style={styles.specialText}>CHEF&apos;S SPECIAL</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.headingSmall}>{dish.name}</Text>
                    {!!(dish.shortDescription || dish.description) && (
                      <Text style={styles.muted}>{dish.shortDescription || dish.description}</Text>
                    )}
                    <View style={[styles.rowGap, { flexWrap: 'wrap', marginTop: 8, marginBottom: 10 }]}>
                      {(dish.servingOptions || []).map((o) => (
                        <View key={o._id || o.name} style={styles.priceBadge}>
                          <Text style={styles.priceBadgeText}>
                            {o.name}: {money(o.price)}
                          </Text>
                        </View>
                      ))}
                    </View>
                    <Button
                      title={`Select & Add (${defOpt ? money(defOpt.price) : 'Options'})`}
                      compact
                      onPress={() => openPicker(dish)}
                    />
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
                          + {line.addons.map((a) => a.name).join(', ')}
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
                  <View style={styles.rowBetween}>
                    <Text style={styles.muted}>GST (5%)</Text>
                    <Text>{money(taxEstimate)}</Text>
                  </View>
                  <View style={[styles.rowBetween, { marginTop: 6 }]}>
                    <Text style={styles.headingSmall}>Est. Folio Total</Text>
                    <Text style={[styles.headingSmall, { color: colors.wine }]}>{money(totalEstimate)}</Text>
                  </View>
                </View>
                <Button
                  title={submitting ? 'Sending Order…' : 'Place Room Service Order'}
                  onPress={placeOrder}
                  busy={submitting}
                />
              </View>
            )}
          </Card>
        </>
      )}

      {/* Room Service Order History */}
      <View style={[styles.rowBetween, { marginTop: 18, marginBottom: 10 }]}>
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
                    <Text
                      key={st}
                      style={[
                        styles.stepPill,
                        idx <= stepIdx ? styles.stepPillDone : undefined,
                      ]}
                    >
                      {st.replaceAll('_', ' ')}
                    </Text>
                  ))}
                </View>
              )}
              {order.status === 'PENDING' && (
                <View style={{ marginTop: 10 }}>
                  <Button
                    title="Cancel Pending Order"
                    compact
                    secondary
                    onPress={() => cancelOrder(order._id)}
                  />
                </View>
              )}
            </Card>
          );
        })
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
                <View key={group._id || group.title} style={{ marginBottom: 12 }}>
                  <Text style={styles.eyebrow}>
                    {group.title.toUpperCase()} ({group.required ? 'REQUIRED' : 'OPTIONAL'})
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
                placeholder="e.g. Less spicy, no onion"
              />
              <Button title="Add to Room Service Tray" onPress={addDishToTray} />
              <Button title="Cancel" secondary onPress={() => setPickerItem(null)} />
            </ScrollView>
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
