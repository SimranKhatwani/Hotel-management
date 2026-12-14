import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Minus, Plus, Receipt, Trash2 } from 'lucide-react-native';
import { staffApi } from '../services/hotelApi';
import { colors, radius, typography } from '../theme';
import { Button, Card, Field, Notice, Title } from '../components/ui';
import { adminStyles, money, SelectChips, StatusChip } from './adminShared';

const SECTIONS = [
  { key: 'DINING', label: 'Dining' },
  { key: 'HIGH_TEA', label: 'High Tea' },
  { key: 'POOLSIDE_DINING', label: 'Poolside Dining' },
];

const NEXT_STATUS = {
  RESTAURANT: {
    PENDING: ['ACCEPTED', 'CANCELLED'],
    ACCEPTED: ['PREPARING', 'CANCELLED'],
    PREPARING: ['READY', 'CANCELLED'],
    READY: ['DELIVERED', 'COMPLETED'],
    DELIVERED: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: [],
  },
  ROOM_SERVICE: {
    PENDING: ['ACCEPTED', 'CANCELLED'],
    ACCEPTED: ['PREPARING', 'CANCELLED'],
    PREPARING: ['READY', 'CANCELLED'],
    READY: ['OUT_FOR_DELIVERY', 'DELIVERED'],
    OUT_FOR_DELIVERY: ['DELIVERED'],
    DELIVERED: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: [],
  },
};

function toneForStatus(status) {
  const s = String(status || '').toUpperCase();
  if (['APPROVED', 'PAID', 'CHARGED_TO_ROOM', 'DELIVERED', 'COMPLETED', 'ACTIVE', 'READY'].includes(s)) return 'green';
  if (['ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'SEATED'].includes(s)) return 'wine';
  if (['PENDING', 'UNPAID'].includes(s)) return 'brass';
  return 'red';
}

export default function AdminRestaurantPanel({ data, runAction, mutating, canEdit }) {
  const tables = data.tables || [];
  const restaurantOrders = data.restaurantOrders || [];
  const roomServiceOrders = data.roomServiceOrders || [];
  const tableReservations = data.tableReservations || [];
  const menuCategories = data.menuCategories || [];
  const menuItems = data.menuItems || [];
  const bookings = data.bookings || [];
  const checkedInBookings = useMemo(
    () => bookings.filter((b) => String(b.bookingStatus || b.status).toUpperCase() === 'CHECKED_IN'),
    [bookings]
  );

  const [subTab, setSubTab] = useState('pos');

  // POS State
  const [posSection, setPosSection] = useState('DINING');
  const [posTableId, setPosTableId] = useState('');
  const [posReservationId, setPosReservationId] = useState('');
  const [posGuestName, setPosGuestName] = useState('');
  const [posNotes, setPosNotes] = useState('');
  const [posCart, setPosCart] = useState([]);
  const [pickerItem, setPickerItem] = useState(null);
  const [pickerTableId, setPickerTableId] = useState('');
  const [pickerServingId, setPickerServingId] = useState('');
  const [pickerAddonIds, setPickerAddonIds] = useState([]);
  const [pickerQty, setPickerQty] = useState(1);

  // Filters
  const [resSection, setResSection] = useState('ALL');
  const [menuSection, setMenuSection] = useState('DINING');

  // Modals
  const [billModalOrder, setBillModalOrder] = useState(null);
  const [billPayMethod, setBillPayMethod] = useState('UPI');
  const [billGuestName, setBillGuestName] = useState('');
  const [billBookingId, setBillBookingId] = useState('');

  const [tableModal, setTableModal] = useState(false);
  const [tableDraft, setTableDraft] = useState({
    id: '',
    section: 'DINING',
    tableNumber: '',
    tableName: '',
    capacity: '4',
    isAvailable: true,
  });

  const [rsModal, setRsModal] = useState(false);
  const [rsDraft, setRsDraft] = useState({
    bookingId: '',
    menuItemId: '',
    servingOptionId: '',
    quantity: '1',
    specialInstructions: '',
  });

  const [menuModal, setMenuModal] = useState(false);
  const [menuDraft, setMenuDraft] = useState({
    id: '',
    section: 'DINING',
    categoryId: '',
    name: '',
    shortDescription: '',
    foodType: 'VEGETARIAN',
    servingName: 'Regular',
    servingPrice: '',
    secondServingName: '',
    secondServingPrice: '',
    addonName: '',
    addonPrice: '',
    isAvailable: true,
    isPublished: true,
    roomServiceAvailable: false,
    isChefSpecial: false,
  });

  const sectionTables = useMemo(
    () => tables.filter((t) => t.section === posSection && t.status === 'ACTIVE'),
    [tables, posSection]
  );

  const posMenuItems = useMemo(
    () =>
      menuItems.filter(
        (i) =>
          i.section === posSection &&
          i.status === 'ACTIVE' &&
          i.isAvailable &&
          !i.isArchived &&
          i.isPublished
      ),
    [menuItems, posSection]
  );

  const rsEligibleMenuItems = useMemo(
    () =>
      menuItems.filter(
        (i) =>
          i.roomServiceAvailable &&
          i.status === 'ACTIVE' &&
          i.isAvailable &&
          !i.isArchived
      ),
    [menuItems]
  );

  const openDishPicker = (dish) => {
    const avail = (dish.servingOptions || []).filter((o) => o.isAvailable !== false);
    const def = avail.find((o) => o.isDefault) || avail[0] || dish.servingOptions?.[0];
    const validTicketTable =
      posTableId && sectionTables.some((t) => String(t._id) === String(posTableId)) ? posTableId : '';
    setPickerItem(dish);
    setPickerTableId(posCart.length > 0 ? validTicketTable : validTicketTable);
    setPickerServingId(def?._id || '');
    setPickerAddonIds([]);
    setPickerQty(1);
  };

  const addDishToPos = () => {
    if (!pickerItem) return;
    const chosenTableId = posCart.length > 0 ? posTableId : pickerTableId;
    const matchedTable = sectionTables.find((t) => String(t._id) === String(chosenTableId));
    if (!matchedTable) return;
    const serving =
      (pickerItem.servingOptions || []).find((o) => String(o._id) === String(pickerServingId)) ||
      pickerItem.servingOptions?.[0];
    if (!serving) return;
    const chosenAddons = (pickerItem.customizationGroups || [])
      .flatMap((g) => g.options || [])
      .filter((o) => pickerAddonIds.includes(o._id));
    const unitTotal =
      Number(serving.price || 0) +
      chosenAddons.reduce((s, a) => s + Number(a.additionalPrice || 0), 0);
    if (posCart.length === 0) {
      setPosTableId(matchedTable._id);
    }
    setPosCart((prev) => [
      ...prev,
      {
        key: `${pickerItem._id}-${serving._id || serving.name}-${Date.now()}-${Math.random()}`,
        menuItemId: pickerItem._id,
        name: pickerItem.name,
        tableId: matchedTable._id,
        tableNumber: matchedTable.tableNumber,
        servingOptionId: serving._id,
        servingName: serving.name,
        addonOptionIds: chosenAddons.map((a) => a._id),
        addons: chosenAddons,
        quantity: Number(pickerQty || 1),
        lineEst: unitTotal * Number(pickerQty || 1),
      },
    ]);
    setPickerItem(null);
  };

  const submitPosOrder = () => {
    if (!posTableId || !posCart.length) return;
    const selectedTable = sectionTables.find((t) => t._id === posTableId);
    runAction(async () => {
      await staffApi.createRestaurantOrder({
        section: posSection,
        tableId: posTableId,
        tableNumber: selectedTable?.tableNumber,
        reservationId: posReservationId || undefined,
        guestName: posGuestName.trim() || undefined,
        specialInstructions: posNotes.trim(),
        items: posCart.map((l) => ({
          menuItemId: l.menuItemId,
          servingOptionId: l.servingOptionId,
          servingName: l.servingName,
          addonOptionIds: l.addonOptionIds,
          quantity: l.quantity,
        })),
        idempotencyKey: `mob-pos-${posTableId}-${Date.now()}`,
      });
      setPosCart([]);
      setPosTableId('');
      setPosNotes('');
      setSubTab('restaurant-orders');
    }, 'Restaurant order created.');
  };

  const posSubTotal = posCart.reduce((s, l) => s + l.lineEst, 0);
  const posTax = Math.round(posSubTotal * 0.05 * 100) / 100;
  const posGrandTotal = posSubTotal + posTax;

  const filteredReservations = useMemo(
    () => tableReservations.filter((r) => resSection === 'ALL' || (r.section || 'DINING') === resSection),
    [tableReservations, resSection]
  );

  const visibleMenuCategories = useMemo(
    () => menuCategories.filter((c) => c.section === menuSection && !c.isArchived),
    [menuCategories, menuSection]
  );

  const visibleMenuItems = useMemo(
    () => menuItems.filter((i) => i.section === menuSection && !i.isArchived),
    [menuItems, menuSection]
  );

  const openEditMenu = (item = null) => {
    const s1 = item?.servingOptions?.[0] || { name: 'Half Plate', price: '' };
    const s2 = item?.servingOptions?.[1] || { name: '', price: '' };
    const firstAddon = item?.customizationGroups?.[0]?.options?.[0] || { name: '', additionalPrice: '' };
    setMenuDraft({
      id: item?._id || '',
      section: item?.section || menuSection,
      categoryId: item?.categoryId?._id || item?.categoryId || visibleMenuCategories[0]?._id || '',
      name: item?.name || '',
      shortDescription: item?.shortDescription || '',
      foodType: item?.foodType || 'VEGETARIAN',
      servingName: s1.name || 'Regular',
      servingPrice: s1.price !== undefined && s1.price !== '' ? String(s1.price) : '',
      secondServingName: s2.name || '',
      secondServingPrice: s2.price !== undefined && s2.price !== '' ? String(s2.price) : '',
      addonName: firstAddon.name || '',
      addonPrice:
        firstAddon.additionalPrice !== undefined && firstAddon.additionalPrice !== ''
          ? String(firstAddon.additionalPrice)
          : '',
      isAvailable: item ? item.isAvailable !== false : true,
      isPublished: item ? Boolean(item.isPublished) : true,
      roomServiceAvailable: Boolean(item?.roomServiceAvailable),
      isChefSpecial: Boolean(item?.isChefSpecial),
    });
    setMenuModal(true);
  };

  const submitMenuForm = () => {
    if (!menuDraft.name.trim() || !menuDraft.categoryId || menuDraft.servingPrice === '') return;
    const servingOptions = [
      {
        name: menuDraft.servingName.trim() || 'Regular',
        price: Number(menuDraft.servingPrice || 0),
        isDefault: true,
        isAvailable: true,
      },
    ];
    if (menuDraft.secondServingName.trim() && menuDraft.secondServingPrice !== '') {
      servingOptions.push({
        name: menuDraft.secondServingName.trim(),
        price: Number(menuDraft.secondServingPrice || 0),
        isDefault: false,
        isAvailable: true,
      });
    }
    const customizationGroups = menuDraft.addonName.trim()
      ? [
          {
            title: 'Add-ons & Extras',
            required: false,
            minSelections: 0,
            maxSelections: 2,
            options: [
              {
                name: menuDraft.addonName.trim(),
                additionalPrice: Number(menuDraft.addonPrice || 0),
                isAvailable: true,
              },
            ],
          },
        ]
      : [];

    const payload = {
      section: menuDraft.section,
      categoryId: menuDraft.categoryId,
      name: menuDraft.name.trim(),
      shortDescription: menuDraft.shortDescription.trim(),
      foodType: menuDraft.foodType,
      servingOptions,
      customizationGroups,
      isAvailable: menuDraft.isAvailable,
      status: menuDraft.isAvailable ? 'ACTIVE' : 'INACTIVE',
      isPublished: menuDraft.isPublished,
      roomServiceAvailable: menuDraft.roomServiceAvailable,
      isChefSpecial: menuDraft.isChefSpecial,
    };

    runAction(async () => {
      if (menuDraft.id) await staffApi.updateMenuItem(menuDraft.id, payload);
      else await staffApi.createMenuItem(payload);
      setMenuModal(false);
    }, 'Menu item saved.');
  };

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        <View style={styles.tabRow}>
          {[
            { id: 'pos', label: 'POS Entry' },
            { id: 'restaurant-orders', label: `Rest. Orders (${restaurantOrders.length})` },
            { id: 'room-service', label: `Room Service (${roomServiceOrders.length})` },
            { id: 'reservations', label: `Reservations (${tableReservations.length})` },
            { id: 'tables', label: `Tables (${tables.length})` },
            { id: 'menu', label: `Menus (${menuItems.length})` },
          ].map((tab) => {
            const active = subTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setSubTab(tab.id)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* 1. POS ENTRY */}
      {subTab === 'pos' && (
        <View>
          <Card>
            <SelectChips
              label="1. Dining Section"
              options={SECTIONS}
              value={posSection}
              onChange={(v) => {
                if (posCart.length > 0 && v !== posSection) return;
                setPosSection(v);
                setPosTableId('');
              }}
              getValue={(s) => s.key}
              getLabel={(s) => s.label}
            />
            {posCart.length > 0 && (
              <Text style={adminStyles.cardSub}>
                Ticket locked to Table {sectionTables.find((t) => String(t._id) === String(posTableId))?.tableNumber || ''} ({SECTIONS.find((s) => s.key === posSection)?.label}).
              </Text>
            )}
            {!sectionTables.length && <Notice tone="error">No tables configured for this section yet.</Notice>}
            <Field
              label="Guest Name (Optional for walk-ins)"
              value={posGuestName}
              onChangeText={setPosGuestName}
              placeholder="Walk-in guest name"
            />
          </Card>

          <Text style={styles.subHeading}>2. Tap Published Dishes ({posMenuItems.length})</Text>
          {!posMenuItems.length && (
            <Notice>No published available dishes for {SECTIONS.find((s) => s.key === posSection)?.label}.</Notice>
          )}
          {posMenuItems.map((dish) => {
            const def = dish.servingOptions?.find((o) => o.isDefault) || dish.servingOptions?.[0];
            return (
              <Card key={dish._id}>
                <View style={adminStyles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={adminStyles.cardTitle}>{dish.name}</Text>
                    <Text style={adminStyles.cardSub}>
                      {def ? `${def.name}: ${money(def.price)}` : 'Select serving'}
                    </Text>
                  </View>
                  <Pressable onPress={() => openDishPicker(dish)} style={adminStyles.actionBtn}>
                    <Text style={adminStyles.actionBtnText}>+ Add</Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}

          {posCart.length > 0 && (
            <Card>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>
                  Ticket · Table {sectionTables.find((t) => String(t._id) === String(posTableId))?.tableNumber || ''}
                </Text>
                <Pressable onPress={() => { setPosCart([]); setPosTableId(''); }} style={adminStyles.secondaryBtn}>
                  <Text style={adminStyles.secondaryBtnText}>Clear Ticket</Text>
                </Pressable>
              </View>
              {posCart.map((line) => (
                <View key={line.key} style={styles.ticketRow}>
                  <Text style={{ flex: 1, fontSize: 12, color: colors.ink }}>
                    {line.quantity}x {line.name} ({line.servingName})
                  </Text>
                  <Text style={{ fontWeight: '700', color: colors.wine }}>{money(line.lineEst)}</Text>
                  <Pressable onPress={() => setPosCart((p) => p.filter((x) => x.key !== line.key))}>
                    <Trash2 size={14} color="#B91C1C" />
                  </Pressable>
                </View>
              ))}
              <Field label="Kitchen Note" value={posNotes} onChangeText={setPosNotes} />
              <Text style={adminStyles.cardSub}>
                Est. Subtotal {money(posSubTotal)} + GST {money(posTax)} = <Text style={{ fontWeight: '700' }}>{money(posGrandTotal)}</Text>
              </Text>
              <View style={{ marginTop: 10 }}>
                <Button title="Confirm Restaurant Order" onPress={submitPosOrder} busy={mutating} disabled={!posTableId} />
              </View>
            </Card>
          )}
        </View>
      )}

      {/* 2. RESTAURANT ORDERS & BILLS */}
      {subTab === 'restaurant-orders' && (
        <View>
          {!restaurantOrders.length && <Notice>No restaurant table orders yet.</Notice>}
          {restaurantOrders.map((order) => {
            const nextStates = NEXT_STATUS.RESTAURANT[order.status] || [];
            const settled = ['PAID', 'CHARGED_TO_ROOM'].includes(order.paymentStatus);
            return (
              <Card key={order._id}>
                <View style={adminStyles.rowBetween}>
                  <Text style={adminStyles.cardTitle}>
                    {order.orderNumber} · Table {order.tableNumber}
                  </Text>
                  <StatusChip label={order.status.replaceAll('_', ' ')} tone={toneForStatus(order.status)} />
                </View>
                <Text style={adminStyles.cardSub}>
                  {(order.section || 'DINING').replaceAll('_', ' ')} · {order.guestName || 'Walk-in'}
                </Text>
                {(order.items || []).map((i, idx) => (
                  <Text key={`${i.menuItemId}-${idx}`} style={styles.itemLine}>
                    {i.quantity}x {i.name} ({i.servingName}) — {money(i.lineSubtotal)}
                  </Text>
                ))}
                <Text style={adminStyles.cardPrice}>
                  Total {money(order.totalAmount)} · Bill: {order.paymentStatus.replaceAll('_', ' ')}
                </Text>
                {canEdit && (
                  <View style={[adminStyles.wrapRow, { marginTop: 8 }]}>
                    {nextStates.map((st) => (
                      <Pressable
                        key={st}
                        onPress={() =>
                          runAction(() => staffApi.updateDiningOrderStatus(order._id, st), `Marked ${st}`)
                        }
                        style={st === 'CANCELLED' ? adminStyles.dangerBtn : adminStyles.secondaryBtn}
                        disabled={mutating}
                      >
                        <Text style={st === 'CANCELLED' ? adminStyles.dangerBtnText : adminStyles.secondaryBtnText}>
                          {st === 'CANCELLED' ? 'Cancel' : `Mark ${st}`}
                        </Text>
                      </Pressable>
                    ))}
                    {order.billId && (
                      <Pressable
                        onPress={() => {
                          setBillModalOrder(order);
                          setBillGuestName(order.guestName || '');
                          setBillBookingId(checkedInBookings[0]?._id || '');
                        }}
                        style={adminStyles.actionBtn}
                      >
                        <Text style={adminStyles.actionBtnText}>
                          {settled ? 'View Bill' : 'Settle Bill'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      )}

      {/* 3. ROOM SERVICE ORDERS */}
      {subTab === 'room-service' && (
        <View>
          {canEdit && checkedInBookings.length > 0 && rsEligibleMenuItems.length > 0 && (
            <View style={[adminStyles.headerActions, { marginBottom: 10 }]}>
              <Text style={adminStyles.cardSub}>{roomServiceOrders.length} room service orders</Text>
              <Pressable
                onPress={() => {
                  const firstDish = rsEligibleMenuItems[0];
                  setRsDraft({
                    bookingId: checkedInBookings[0]._id,
                    menuItemId: firstDish._id,
                    servingOptionId: firstDish.servingOptions?.[0]?._id || '',
                    quantity: '1',
                    specialInstructions: '',
                  });
                  setRsModal(true);
                }}
                style={adminStyles.actionBtn}
              >
                <Text style={adminStyles.actionBtnText}>+ New Room Service</Text>
              </Pressable>
            </View>
          )}
          {!roomServiceOrders.length && <Notice>No Room Service orders yet.</Notice>}
          {roomServiceOrders.map((order) => {
            const nextStates = NEXT_STATUS.ROOM_SERVICE[order.status] || [];
            return (
              <Card key={order._id}>
                <View style={adminStyles.rowBetween}>
                  <Text style={adminStyles.cardTitle}>
                    {order.orderNumber} · Room {order.roomNumber}
                  </Text>
                  <StatusChip label={order.status.replaceAll('_', ' ')} tone={toneForStatus(order.status)} />
                </View>
                <Text style={adminStyles.cardSub}>
                  {order.guestName} · Booking {order.bookingId?.bookingNumber || ''}
                </Text>
                {(order.items || []).map((i, idx) => (
                  <Text key={`${i.menuItemId}-${idx}`} style={styles.itemLine}>
                    {i.quantity}x {i.name} ({i.servingName}) — {money(i.lineSubtotal)}
                  </Text>
                ))}
                <Text style={adminStyles.cardPrice}>
                  {money(order.totalAmount)} · {order.folioPosted ? 'Posted to Folio' : 'Folio Pending'}
                </Text>
                {canEdit && nextStates.length > 0 && (
                  <View style={[adminStyles.wrapRow, { marginTop: 8 }]}>
                    {nextStates.map((st) => (
                      <Pressable
                        key={st}
                        onPress={() =>
                          runAction(() => staffApi.updateDiningOrderStatus(order._id, st), `Marked ${st}`)
                        }
                        style={st === 'CANCELLED' ? adminStyles.dangerBtn : adminStyles.actionBtn}
                        disabled={mutating}
                      >
                        <Text style={st === 'CANCELLED' ? adminStyles.dangerBtnText : adminStyles.actionBtnText}>
                          {st === 'CANCELLED' ? 'Cancel' : st.replaceAll('_', ' ')}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      )}

      {/* 4. TABLE RESERVATIONS */}
      {subTab === 'reservations' && (
        <View>
          <SelectChips
            label="Filter Section"
            options={[{ key: 'ALL', label: 'All' }, ...SECTIONS]}
            value={resSection}
            onChange={setResSection}
            getValue={(s) => s.key}
            getLabel={(s) => s.label}
          />
          {!filteredReservations.length && <Notice>No table reservations in this section.</Notice>}
          {filteredReservations.map((r) => {
            const st = String(r.status || 'PENDING').toUpperCase();
            const matchingTables = tables.filter(
              (t) => t.section === (r.section || 'DINING') && t.status === 'ACTIVE'
            );
            return (
              <Card key={r._id}>
                <View style={adminStyles.rowBetween}>
                  <Text style={adminStyles.cardTitle}>
                    {r.reservationNumber} · {(r.section || 'DINING').replaceAll('_', ' ')}
                  </Text>
                  <StatusChip label={st} tone={toneForStatus(st)} />
                </View>
                <Text style={adminStyles.cardSub}>
                  {r.guestName} ({r.guestPhone}) · {r.partySize} Guests
                </Text>
                <Text style={adminStyles.cardSub}>
                  {r.reservationDate} · {r.timeSlot} {r.tableNumber ? `· Table ${r.tableNumber}` : ''}
                </Text>
                {canEdit && matchingTables.length > 0 && !['CANCELLED', 'COMPLETED'].includes(st) && (
                  <View style={{ marginTop: 8 }}>
                    <SelectChips
                      label="Assign Table"
                      options={matchingTables}
                      value={r.tableId || ''}
                      onChange={(tid) =>
                        runAction(() => staffApi.updateTableReservationDetails(r._id, { tableId: tid }), 'Table assigned')
                      }
                      getValue={(t) => t._id}
                      getLabel={(t) => t.tableNumber}
                    />
                  </View>
                )}
                {canEdit && !['CANCELLED', 'COMPLETED'].includes(st) && (
                  <View style={adminStyles.wrapRow}>
                    {st === 'PENDING' && (
                      <Pressable
                        onPress={() => runAction(() => staffApi.updateTableReservationDetails(r._id, { status: 'APPROVED' }), 'Reservation approved')}
                        style={adminStyles.actionBtn}
                      >
                        <Text style={adminStyles.actionBtnText}>Approve</Text>
                      </Pressable>
                    )}
                    {st === 'APPROVED' && (
                      <Pressable
                        onPress={() => runAction(() => staffApi.updateTableReservationDetails(r._id, { status: 'SEATED' }), 'Guest seated')}
                        style={adminStyles.actionBtn}
                      >
                        <Text style={adminStyles.actionBtnText}>Seat</Text>
                      </Pressable>
                    )}
                    {st === 'SEATED' && (
                      <Pressable
                        onPress={() => runAction(() => staffApi.updateTableReservationDetails(r._id, { status: 'COMPLETED' }), 'Completed')}
                        style={adminStyles.actionBtn}
                      >
                        <Text style={adminStyles.actionBtnText}>Complete</Text>
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => runAction(() => staffApi.updateTableReservationDetails(r._id, { status: 'CANCELLED' }), 'Reservation cancelled')}
                      style={adminStyles.dangerBtn}
                    >
                      <Text style={adminStyles.dangerBtnText}>Cancel</Text>
                    </Pressable>
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      )}

      {/* 5. DINING TABLES */}
      {subTab === 'tables' && (
        <View>
          {canEdit && (
            <View style={[adminStyles.headerActions, { marginBottom: 10 }]}>
              <Text style={adminStyles.cardSub}>{tables.length} configured tables</Text>
              <Pressable
                onPress={() => {
                  setTableDraft({ id: '', section: 'DINING', tableNumber: '', tableName: '', capacity: '4', isAvailable: true });
                  setTableModal(true);
                }}
                style={adminStyles.actionBtn}
              >
                <Text style={adminStyles.actionBtnText}>+ Add Table</Text>
              </Pressable>
            </View>
          )}
          {!tables.length && <Notice>No dining tables configured yet.</Notice>}
          {tables.map((t) => (
            <Card key={t._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>
                  {t.tableNumber} {t.tableName ? `· ${t.tableName}` : ''}
                </Text>
                <StatusChip label={t.isAvailable ? 'Available' : 'Occupied'} tone={t.isAvailable ? 'green' : 'brass'} />
              </View>
              <Text style={adminStyles.cardSub}>
                {(t.section || 'DINING').replaceAll('_', ' ')} · {t.capacity} Seats
              </Text>
              {canEdit && (
                <View style={[adminStyles.wrapRow, { marginTop: 8 }]}>
                  <Pressable
                    onPress={() => {
                      setTableDraft({
                        id: t._id,
                        section: t.section,
                        tableNumber: t.tableNumber,
                        tableName: t.tableName || '',
                        capacity: String(t.capacity || 4),
                        isAvailable: t.isAvailable !== false,
                      });
                      setTableModal(true);
                    }}
                    style={adminStyles.secondaryBtn}
                  >
                    <Text style={adminStyles.secondaryBtnText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => runAction(() => staffApi.deleteDiningTable(t._id), 'Table removed')}
                    style={adminStyles.dangerBtn}
                  >
                    <Text style={adminStyles.dangerBtnText}>Deactivate</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          ))}
        </View>
      )}

      {/* 6. 3-SECTION MENU MANAGEMENT */}
      {subTab === 'menu' && (
        <View>
          <SelectChips
            label="Menu Section"
            options={SECTIONS}
            value={menuSection}
            onChange={setMenuSection}
            getValue={(s) => s.key}
            getLabel={(s) => s.label}
          />
          {canEdit && (
            <View style={[adminStyles.headerActions, { marginBottom: 10 }]}>
              <Text style={adminStyles.cardSub}>{visibleMenuItems.length} dishes in {menuSection.replaceAll('_', ' ')}</Text>
              <Pressable onPress={() => openEditMenu(null)} style={adminStyles.actionBtn}>
                <Text style={adminStyles.actionBtnText}>+ Add Dish</Text>
              </Pressable>
            </View>
          )}
          {!visibleMenuItems.length && <Notice>No menu dishes created in this section yet.</Notice>}
          {visibleMenuItems.map((item) => (
            <Card key={item._id}>
              <View style={adminStyles.rowBetween}>
                <Text style={adminStyles.cardTitle}>{item.name}</Text>
                <StatusChip
                  label={item.isPublished ? (item.isAvailable ? 'Published' : 'Unavailable') : 'Draft'}
                  tone={item.isPublished && item.isAvailable ? 'green' : 'brass'}
                />
              </View>
              <Text style={adminStyles.cardSub}>
                {item.categoryId?.name || 'Menu'} · {String(item.foodType || '').replaceAll('_', ' ')}
                {item.roomServiceAvailable ? ' · Room Service' : ''}
              </Text>
              <View style={{ marginTop: 4 }}>
                {(item.servingOptions || []).map((o) => (
                  <Text key={o._id || o.name} style={styles.itemLine}>
                    {o.name}: {money(o.price)}
                  </Text>
                ))}
              </View>
              {canEdit && (
                <View style={[adminStyles.wrapRow, { marginTop: 8 }]}>
                  <Pressable onPress={() => openEditMenu(item)} style={adminStyles.secondaryBtn}>
                    <Text style={adminStyles.secondaryBtnText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      runAction(
                        () => staffApi.updateMenuItem(item._id, { section: item.section, isPublished: !item.isPublished }),
                        item.isPublished ? 'Unpublished' : 'Published'
                      )
                    }
                    style={adminStyles.secondaryBtn}
                  >
                    <Text style={adminStyles.secondaryBtnText}>{item.isPublished ? 'Unpublish' : 'Publish'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => runAction(() => staffApi.archiveMenuItem(item._id), 'Item archived')}
                    style={adminStyles.dangerBtn}
                  >
                    <Text style={adminStyles.dangerBtnText}>Archive</Text>
                  </Pressable>
                </View>
              )}
            </Card>
          ))}
        </View>
      )}

      {/* POS Dish Serving Picker Modal */}
      <Modal visible={Boolean(pickerItem)} transparent animationType="slide" onRequestClose={() => setPickerItem(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <ScrollView>
              <Title eyebrow="Configure Item">{pickerItem?.name}</Title>
              <SelectChips
                label={`Dining Table (${SECTIONS.find((s) => s.key === posSection)?.label}) *`}
                options={sectionTables}
                value={posCart.length > 0 ? posTableId : pickerTableId}
                onChange={(v) => {
                  if (posCart.length === 0) setPickerTableId(v);
                }}
                getValue={(t) => t._id}
                getLabel={(t) => `Table ${t.tableNumber} (${t.capacity}p)`}
              />
              {posCart.length > 0 && (
                <Text style={adminStyles.cardSub}>
                  Locked to Table {sectionTables.find((t) => String(t._id) === String(posTableId))?.tableNumber || ''} for current ticket.
                </Text>
              )}
              {(pickerItem?.servingOptions || []).map((opt) => {
                const active = String(pickerServingId) === String(opt._id);
                return (
                  <Pressable
                    key={opt._id || opt.name}
                    onPress={() => setPickerServingId(opt._id)}
                    style={[styles.optionRow, active && styles.optionRowActive]}
                  >
                    <Text>{opt.name}</Text>
                    <Text style={{ fontWeight: '700', color: colors.wine }}>{money(opt.price)}</Text>
                  </Pressable>
                );
              })}
              {(pickerItem?.customizationGroups || []).map((g) => (
                <View key={g._id || g.title} style={{ marginTop: 8 }}>
                  <Text style={adminStyles.cardSub}>{g.title}</Text>
                  {(g.options || []).map((opt) => {
                    const checked = pickerAddonIds.includes(opt._id);
                    return (
                      <Pressable
                        key={opt._id}
                        onPress={() =>
                          setPickerAddonIds((p) => (p.includes(opt._id) ? p.filter((x) => x !== opt._id) : [...p, opt._id]))
                        }
                        style={[styles.optionRow, checked && styles.optionRowActive]}
                      >
                        <Text>{opt.name}</Text>
                        <Text>+{money(opt.additionalPrice || 0)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              <Field
                label="Quantity"
                value={String(pickerQty)}
                onChangeText={(v) => setPickerQty(Math.max(1, Number(v.replace(/\D/g, '')) || 1))}
                keyboardType="number-pad"
              />
              <Button
                title="Add to Order Ticket"
                disabled={!sectionTables.length || !(posCart.length > 0 ? posTableId : pickerTableId)}
                onPress={addDishToPos}
              />
              <Button title="Cancel" secondary onPress={() => setPickerItem(null)} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Settle Restaurant Bill Modal */}
      <Modal visible={Boolean(billModalOrder)} transparent animationType="slide" onRequestClose={() => setBillModalOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <ScrollView>
              <Title eyebrow="Restaurant Bill">
                {billModalOrder?.billId?.billNumber || billModalOrder?.orderNumber}
              </Title>
              <Text style={adminStyles.cardSub}>
                Table {billModalOrder?.tableNumber} · Total {money(billModalOrder?.totalAmount)}
              </Text>
              <Text style={adminStyles.cardSub}>
                Status: {billModalOrder?.paymentStatus}
              </Text>
              {!['PAID', 'CHARGED_TO_ROOM'].includes(billModalOrder?.paymentStatus) && (
                <View style={{ marginTop: 10 }}>
                  <Field
                    label={`Guest / Patron Name ${billPayMethod !== 'ROOM_CHARGE' ? '*' : '(Optional)'}`}
                    value={billGuestName}
                    onChangeText={setBillGuestName}
                    placeholder="Enter guest name for bill & receipt"
                  />
                  <SelectChips
                    label="Settlement Method"
                    options={['CASH', 'UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'ROOM_CHARGE']}
                    value={billPayMethod}
                    onChange={setBillPayMethod}
                  />
                  {billPayMethod === 'ROOM_CHARGE' && (
                    <SelectChips
                      label="Checked-In Booking"
                      options={checkedInBookings}
                      value={billBookingId}
                      onChange={setBillBookingId}
                      getValue={(b) => b._id}
                      getLabel={(b) => `${b.bookingNumber || 'Stay'} (${b.guestName || 'Guest'})`}
                    />
                  )}
                  <Button
                    title={`Settle ${money(billModalOrder?.totalAmount)}`}
                    busy={mutating}
                    disabled={billPayMethod !== 'ROOM_CHARGE' && !billGuestName.trim()}
                    onPress={() => {
                      const billId = billModalOrder?.billId?._id || billModalOrder?.billId;
                      if (!billId) return;
                      if (billPayMethod !== 'ROOM_CHARGE' && !billGuestName.trim()) return;
                      runAction(async () => {
                        await staffApi.payRestaurantBill(billId, {
                          method: billPayMethod,
                          ...(billGuestName.trim() ? { guestName: billGuestName.trim() } : {}),
                          ...(billPayMethod === 'ROOM_CHARGE' ? { bookingId: billBookingId } : {}),
                        });
                        setBillModalOrder(null);
                      }, 'Restaurant bill settled.');
                    }}
                  />
                </View>
              )}
              <Button title="Close" secondary onPress={() => setBillModalOrder(null)} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add/Edit Table Modal */}
      <Modal visible={tableModal} transparent animationType="slide" onRequestClose={() => setTableModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <ScrollView>
              <Title eyebrow="Dining Seating">{tableDraft.id ? 'Edit Table' : 'Add Table'}</Title>
              <SelectChips
                label="Section"
                options={SECTIONS}
                value={tableDraft.section}
                onChange={(v) => setTableDraft({ ...tableDraft, section: v })}
                getValue={(s) => s.key}
                getLabel={(s) => s.label}
              />
              <Field label="Table Number *" value={tableDraft.tableNumber} onChangeText={(v) => setTableDraft({ ...tableDraft, tableNumber: v })} />
              <Field label="Table Label" value={tableDraft.tableName} onChangeText={(v) => setTableDraft({ ...tableDraft, tableName: v })} />
              <Field label="Capacity" value={tableDraft.capacity} onChangeText={(v) => setTableDraft({ ...tableDraft, capacity: v })} keyboardType="number-pad" />
              <View style={[adminStyles.rowBetween, { marginBottom: 12 }]}>
                <Text style={{ fontSize: 13 }}>Available for Seating</Text>
                <Switch value={tableDraft.isAvailable} onValueChange={(v) => setTableDraft({ ...tableDraft, isAvailable: v })} />
              </View>
              <Button
                title="Save Table"
                busy={mutating}
                onPress={() => {
                  if (!tableDraft.tableNumber.trim()) return;
                  const payload = {
                    section: tableDraft.section,
                    tableNumber: tableDraft.tableNumber.trim(),
                    tableName: tableDraft.tableName.trim(),
                    capacity: Number(tableDraft.capacity || 4),
                    isAvailable: tableDraft.isAvailable,
                  };
                  runAction(async () => {
                    if (tableDraft.id) await staffApi.updateDiningTable(tableDraft.id, payload);
                    else await staffApi.createDiningTable(payload);
                    setTableModal(false);
                  }, 'Table saved.');
                }}
              />
              <Button title="Cancel" secondary onPress={() => setTableModal(false)} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* New Room Service Order Modal */}
      <Modal visible={rsModal} transparent animationType="slide" onRequestClose={() => setRsModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <ScrollView>
              <Title eyebrow="In-Room Dining">New Room Service Order</Title>
              <SelectChips
                label="Checked-In Stay"
                options={checkedInBookings}
                value={rsDraft.bookingId}
                onChange={(v) => setRsDraft({ ...rsDraft, bookingId: v })}
                getValue={(b) => b._id}
                getLabel={(b) => `${b.bookingNumber} · ${b.guestName || 'Guest'}`}
              />
              <SelectChips
                label="Room Service Dish"
                options={rsEligibleMenuItems}
                value={rsDraft.menuItemId}
                onChange={(id) => {
                  const found = rsEligibleMenuItems.find((m) => m._id === id);
                  setRsDraft({
                    ...rsDraft,
                    menuItemId: id,
                    servingOptionId: found?.servingOptions?.[0]?._id || '',
                  });
                }}
                getValue={(m) => m._id}
                getLabel={(m) => m.name}
              />
              <Field label="Quantity" value={rsDraft.quantity} onChangeText={(v) => setRsDraft({ ...rsDraft, quantity: v })} keyboardType="number-pad" />
              <Field label="Instructions" value={rsDraft.specialInstructions} onChangeText={(v) => setRsDraft({ ...rsDraft, specialInstructions: v })} />
              <Button
                title="Create & Post to Folio"
                busy={mutating}
                onPress={() => {
                  if (!rsDraft.bookingId || !rsDraft.menuItemId) return;
                  runAction(async () => {
                    await staffApi.createAdminRoomServiceOrder({
                      bookingId: rsDraft.bookingId,
                      specialInstructions: rsDraft.specialInstructions.trim(),
                      items: [
                        {
                          menuItemId: rsDraft.menuItemId,
                          servingOptionId: rsDraft.servingOptionId || undefined,
                          quantity: Number(rsDraft.quantity || 1),
                        },
                      ],
                    });
                    setRsModal(false);
                  }, 'Room Service order posted to guest folio.');
                }}
              />
              <Button title="Cancel" secondary onPress={() => setRsModal(false)} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add/Edit Menu Item Modal */}
      <Modal visible={menuModal} transparent animationType="slide" onRequestClose={() => setMenuModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <ScrollView>
              <Title eyebrow="Menu Builder">{menuDraft.id ? 'Edit Dish' : 'Add Dish'}</Title>
              <SelectChips
                label="Section"
                options={SECTIONS}
                value={menuDraft.section}
                onChange={(v) => setMenuDraft({ ...menuDraft, section: v })}
                getValue={(s) => s.key}
                getLabel={(s) => s.label}
              />
              <SelectChips
                label="Category *"
                options={visibleMenuCategories}
                value={menuDraft.categoryId}
                onChange={(v) => setMenuDraft({ ...menuDraft, categoryId: v })}
                getValue={(c) => c._id}
                getLabel={(c) => c.name}
              />
              <Field label="Dish Name *" value={menuDraft.name} onChangeText={(v) => setMenuDraft({ ...menuDraft, name: v })} />
              <Field label="Short Description" value={menuDraft.shortDescription} onChangeText={(v) => setMenuDraft({ ...menuDraft, shortDescription: v })} />
              <SelectChips
                label="Food Type"
                options={['VEGETARIAN', 'NON_VEGETARIAN', 'VEGAN', 'EGG']}
                value={menuDraft.foodType}
                onChange={(v) => setMenuDraft({ ...menuDraft, foodType: v })}
              />
              <Field label="Default Serving Label *" value={menuDraft.servingName} onChangeText={(v) => setMenuDraft({ ...menuDraft, servingName: v })} />
              <Field label="Default Price (₹) *" value={menuDraft.servingPrice} onChangeText={(v) => setMenuDraft({ ...menuDraft, servingPrice: v })} keyboardType="decimal-pad" />
              <Field label="Optional 2nd Serving (e.g. Full Plate)" value={menuDraft.secondServingName} onChangeText={(v) => setMenuDraft({ ...menuDraft, secondServingName: v })} />
              <Field label="2nd Serving Price (₹)" value={menuDraft.secondServingPrice} onChangeText={(v) => setMenuDraft({ ...menuDraft, secondServingPrice: v })} keyboardType="decimal-pad" />
              <Field label="Optional Add-on (e.g. Extra Cheese)" value={menuDraft.addonName} onChangeText={(v) => setMenuDraft({ ...menuDraft, addonName: v })} />
              <Field label="Add-on Price (₹)" value={menuDraft.addonPrice} onChangeText={(v) => setMenuDraft({ ...menuDraft, addonPrice: v })} keyboardType="decimal-pad" />
              <View style={[adminStyles.rowBetween, { marginBottom: 8 }]}>
                <Text>Available</Text>
                <Switch value={menuDraft.isAvailable} onValueChange={(v) => setMenuDraft({ ...menuDraft, isAvailable: v })} />
              </View>
              <View style={[adminStyles.rowBetween, { marginBottom: 8 }]}>
                <Text>Publish to Customers</Text>
                <Switch value={menuDraft.isPublished} onValueChange={(v) => setMenuDraft({ ...menuDraft, isPublished: v })} />
              </View>
              <View style={[adminStyles.rowBetween, { marginBottom: 12 }]}>
                <Text>Offer for Room Service</Text>
                <Switch value={menuDraft.roomServiceAvailable} onValueChange={(v) => setMenuDraft({ ...menuDraft, roomServiceAvailable: v })} />
              </View>
              <Button title="Save Menu Item" busy={mutating} onPress={submitMenuForm} />
              <Button title="Cancel" secondary onPress={() => setMenuModal(false)} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  tabRow: { flexDirection: 'row', gap: 8 },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  tabPillActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  tabText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  tabTextActive: { color: colors.white },
  subHeading: {
    fontFamily: typography.display,
    fontSize: 17,
    color: colors.ink,
    marginTop: 8,
    marginBottom: 8,
  },
  itemLine: { fontSize: 12, color: colors.ink, marginTop: 2 },
  ticketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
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
    maxHeight: '88%',
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    marginTop: 6,
  },
  optionRowActive: { borderColor: colors.wine, backgroundColor: '#FAF2F3' },
});
