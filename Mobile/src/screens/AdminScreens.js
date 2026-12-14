import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowRight,
  BedDouble,
  CalendarCheck2,
  Clock,
  DoorOpen,
  IndianRupee,
  LogOut,
  UserCheck,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { staffApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { colors, radius, space, typography } from '../theme';
import { Button, Card, DateField, Field, Notice, Title } from '../components/ui';
import AdminShell, { ADMIN_NAV_GROUPS, canAccessAdminItem } from '../components/AdminShell';
import { OccupancyLineChart, RevenueBarChart } from '../components/DashboardCharts';
import { AdminOperationsView } from './AdminOperationsViews';
import { AdminPropertyView } from './AdminPropertyViews';
import {
  addDays,
  buildAdminDashboardState,
  money,
  normalizeDashboardOverview,
  StatusChip,
} from './adminShared';

const MODULE_META = {
  frontdesk: { title: 'Front Desk', subtitle: 'Arrivals, departures & guest check-in/out', editPerm: ['frontdesk.checkin', 'frontdesk.checkout', 'booking.update'] },
  bookings: { title: 'Reservations', subtitle: 'Bookings, room allocations & walk-ins', editPerm: 'booking.update' },
  inventory: { title: 'Room Inventory', subtitle: '10-day allocation matrix & booking windows', editPerm: 'room.update' },
  housekeeping: { title: 'Housekeeping', subtitle: 'Room cleaning & inspection tasks', editPerm: 'housekeeping.manage' },
  maintenance: { title: 'Maintenance', subtitle: 'Engineering repairs & room blocks', editPerm: 'maintenance.manage' },
  'hotel-profile': { title: 'Hotel Profile', subtitle: 'Property identity, policies & publish status', editPerm: 'hotel.manage' },
  'room-categories': { title: 'Room Categories', subtitle: 'Categories, occupancy, tariffs & room count', editPerm: 'room.update' },
  rooms: { title: 'Rooms', subtitle: 'Room directory, availability & upkeep status', editPerm: 'room.update' },
  pricing: { title: 'Rate & Pricing', subtitle: 'Seasonal pricing & weekend adjustments', editPerm: 'rate.manage' },
  coupons: { title: 'Coupons & Offers', subtitle: 'Promotional codes & redemption limits', editPerm: 'coupon.manage' },
  guests: { title: 'Guests / CRM', subtitle: 'Guest profiles, preferences & VIP tier', editPerm: 'guest.manage' },
  payments: { title: 'Payments & Billing', subtitle: 'Collections, payment modes & GST invoices', editPerm: ['payment.create', 'payment.refund'] },
  folios: { title: 'Guest Folios', subtitle: 'Open folios, extra charges & settlement', editPerm: 'folio.manage' },
  restaurant: { title: 'Restaurant & Dining', subtitle: 'Dining & room service orders', editPerm: 'service.manage' },
  services: { title: 'Guest Services', subtitle: 'Ancillary hotel services catalog', editPerm: 'service.manage' },
  reports: { title: 'Reports & Analytics', subtitle: 'Live revenue, bookings & occupancy KPIs', editPerm: null },
  staff: { title: 'Staff Management', subtitle: 'Team members & role assignments', editPerm: ['staff.update', 'staff.create'] },
  notifications: { title: 'Notifications', subtitle: 'Operational alerts & front desk updates', editPerm: null },
};

async function fetchDashboardOverview() {
  const [dashRes, arrivalsRes, departuresRes] = await Promise.all([
    staffApi.dashboard(),
    staffApi.arrivals().catch(() => null),
    staffApi.departures().catch(() => null),
  ]);
  return normalizeDashboardOverview(dashRes, arrivalsRes, departuresRes);
}

const OPERATIONS_SET = new Set([
  'frontdesk',
  'bookings',
  'inventory',
  'housekeeping',
  'maintenance',
  'reports',
  'staff',
  'notifications',
]);

async function loadModuleDataset(moduleId) {
  switch (moduleId) {
    case 'frontdesk': {
      const [arrivalsRes, departuresRes] = await Promise.all([staffApi.arrivals(), staffApi.departures()]);
      return { arrivals: arrivalsRes.arrivals || [], departures: departuresRes.departures || [] };
    }
    case 'bookings': {
      const [bookingsRes, catRes] = await Promise.all([staffApi.bookings(), staffApi.roomCategories()]);
      return { bookings: bookingsRes.bookings || [], categories: catRes.categories || [] };
    }
    case 'inventory': {
      const [roomsRes, bookingsRes] = await Promise.all([staffApi.rooms(), staffApi.bookings()]);
      return { rooms: roomsRes.rooms || [], bookings: bookingsRes.bookings || [] };
    }
    case 'housekeeping': {
      const [tasksRes, roomsRes] = await Promise.all([staffApi.housekeeping(), staffApi.rooms()]);
      return { tasks: tasksRes.tasks || [], rooms: roomsRes.rooms || [] };
    }
    case 'maintenance': {
      const [reqRes, roomsRes] = await Promise.all([staffApi.maintenance(), staffApi.rooms()]);
      return { requests: reqRes.maintenanceRequests || reqRes.requests || [], rooms: roomsRes.rooms || [] };
    }
    case 'hotel-profile': {
      const res = await staffApi.hotelProfiles();
      return { profile: (res.profiles || res.hotelProfiles || [])[0] || null };
    }
    case 'room-categories': {
      const res = await staffApi.roomCategories();
      return { categories: res.categories || [] };
    }
    case 'rooms': {
      const [roomsRes, catRes] = await Promise.all([staffApi.rooms(), staffApi.roomCategories()]);
      return { rooms: roomsRes.rooms || [], categories: catRes.categories || [] };
    }
    case 'pricing': {
      const [ratesRes, catRes] = await Promise.all([staffApi.rates(), staffApi.roomCategories()]);
      return { rates: ratesRes.rates || [], categories: catRes.categories || [] };
    }
    case 'coupons': {
      const res = await staffApi.coupons();
      return { coupons: res.coupons || [] };
    }
    case 'guests': {
      const res = await staffApi.guests();
      return { guests: res.guests || [] };
    }
    case 'payments': {
      const [payRes, invRes, bookingsRes] = await Promise.all([
        staffApi.payments(),
        staffApi.invoices(),
        staffApi.bookings(),
      ]);
      return {
        payments: payRes.payments || [],
        invoices: invRes.invoices || [],
        bookings: bookingsRes.bookings || [],
      };
    }
    case 'folios': {
      const res = await staffApi.folios();
      return { folios: res.folios || [] };
    }
    case 'restaurant': {
      const [
        tablesRes,
        restOrdRes,
        rsOrdRes,
        tableRes,
        catRes,
        itemRes,
        bookingsRes,
      ] = await Promise.all([
        staffApi.diningTables().catch(() => ({ tables: [] })),
        staffApi.diningOrders({ orderType: 'RESTAURANT', limit: 50 }).catch(() => ({ orders: [] })),
        staffApi.diningOrders({ orderType: 'ROOM_SERVICE', limit: 50 }).catch(() => ({ orders: [] })),
        staffApi.tableReservations().catch(() => ({ reservations: [] })),
        staffApi.menuCategories({ limit: 100 }).catch(() => ({ categories: [] })),
        staffApi.menuItems({ limit: 200 }).catch(() => ({ items: [] })),
        staffApi.bookings().catch(() => ({ bookings: [] })),
      ]);
      return {
        tables: tablesRes.tables || [],
        restaurantOrders: restOrdRes.orders || [],
        roomServiceOrders: rsOrdRes.orders || [],
        tableReservations: tableRes.reservations || [],
        menuCategories: catRes.categories || [],
        menuItems: itemRes.items || [],
        bookings: bookingsRes.bookings || [],
      };
    }
    case 'services': {
      const [servRes, ordRes, bookingsRes] = await Promise.all([
        staffApi.services(),
        staffApi.serviceOrders(),
        staffApi.bookings(),
      ]);
      return {
        services: servRes.services || [],
        orders: ordRes.serviceOrders || ordRes.orders || [],
        tableReservations: [],
        bookings: bookingsRes.bookings || [],
      };
    }
    case 'reports': {
      return fetchDashboardOverview();
    }
    case 'staff': {
      const [staffRes, rolesRes, branchRes, modulesRes] = await Promise.all([
        staffApi.staff(),
        staffApi.roles(),
        staffApi.branches(),
        staffApi.staffModules().catch(() => ({ modules: [] })),
      ]);
      return {
        staff: staffRes.staff || [],
        roles: rolesRes.roles || [],
        branches: branchRes.branches || [],
        modules: modulesRes.modules || [],
      };
    }
    case 'notifications': {
      const res = await staffApi.notifications();
      return { notifications: res.notifications || [] };
    }
    default:
      return {};
  }
}

const DASH_STATUS_TONE = {
  AVAILABLE: 'green',
  CONFIRMED: 'green',
  PAID: 'green',
  SUCCESS: 'green',
  CHECKED_IN: 'wine',
  OCCUPIED: 'wine',
  CHECKED_OUT: 'neutral',
  RESERVED: 'amber',
  PENDING: 'amber',
  CLEANING: 'amber',
  PARTIALLY_PAID: 'amber',
  MAINTENANCE: 'red',
  CANCELLED: 'red',
  FAILED: 'red',
  REFUNDED: 'red',
  BLOCKED: 'neutral',
};

export function AdminHomeScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const isTablet = width >= 680;
  const { session, selectScope, liveEventCount, refreshUnreadCount } = useAuth();
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [dateFilter, setDateFilter] = useState('30d');
  const [customStart, setCustomStart] = useState(() => addDays(new Date().toISOString().slice(0, 10), -30));
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [rawData, setRawData] = useState({ rooms: [], bookings: [], payments: [], loaded: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const permissions = useMemo(
    () => new Set((session?.activeMembership?.permissions || []).map((item) => item.toLowerCase())),
    [session?.activeMembership?.permissions]
  );
  const isOwnerOrAdmin = useMemo(() => {
    const roleCode = String(session?.activeMembership?.role?.code || '').toUpperCase();
    return roleCode === 'TENANT_OWNER' || roleCode === 'SUPER_ADMIN';
  }, [session?.activeMembership?.role?.code]);

  const canRooms = isOwnerOrAdmin || permissions.has('room.view');
  const canBookings = isOwnerOrAdmin || permissions.has('booking.view');
  const canPayments = isOwnerOrAdmin || permissions.has('payment.view');
  const canOperationsDashboard = canRooms || canBookings || canPayments;

  const visibleGroups = useMemo(
    () => ADMIN_NAV_GROUPS
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => item.key !== 'dashboard' && canAccessAdminItem(item, session?.activeMembership, permissions)
        ),
      }))
      .filter((group) => group.items.length > 0),
    [permissions, session?.activeMembership]
  );

  const load = useCallback(async (silent = false, showSync = false) => {
    if (!canOperationsDashboard) {
      setRawData({ rooms: [], bookings: [], payments: [], loaded: true });
      setError('');
      return;
    }
    if (!silent) setBusy(true);
    if (showSync) setSyncing(true);
    setError('');
    try {
      const [roomsRes, bookingsRes, paymentsRes] = await Promise.all([
        canRooms ? staffApi.rooms({ limit: 200 }) : Promise.resolve({ rooms: [] }),
        canBookings ? staffApi.bookings({ limit: 200 }) : Promise.resolve({ bookings: [] }),
        canPayments ? staffApi.payments({ limit: 200 }) : Promise.resolve({ payments: [] }),
      ]);
      setRawData({
        rooms: roomsRes?.rooms || [],
        bookings: bookingsRes?.bookings || [],
        payments: paymentsRes?.payments || [],
        loaded: true,
      });
      refreshUnreadCount();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
      setSyncing(false);
    }
  }, [canOperationsDashboard, canRooms, canBookings, canPayments, refreshUnreadCount]);

  useEffect(() => {
    load(rawData.loaded);
  }, [session?.activeMembership?.membershipId, session?.activeBranch?._id, canOperationsDashboard]);

  useEffect(() => {
    if (liveEventCount > 0 && canOperationsDashboard) {
      load(true);
    }
  }, [liveEventCount, canOperationsDashboard, load]);

  const dash = useMemo(
    () => buildAdminDashboardState({
      rooms: rawData.rooms,
      bookings: rawData.bookings,
      payments: rawData.payments,
      dateFilter,
      customStart,
      customEnd,
      todayStr,
    }),
    [rawData.rooms, rawData.bookings, rawData.payments, dateFilter, customStart, customEnd, todayStr]
  );

  const propertyLabel = session?.activeBranch?.hotelName
    || session?.activeBranch?.name
    || session?.activeMembership?.tenant?.name
    || 'your property';

  const kpiCards = [
    { label: 'Total Rooms', value: dash.totalRooms, icon: BedDouble },
    { label: 'Available Rooms', value: dash.availableRooms, icon: DoorOpen },
    { label: 'Occupied Rooms', value: dash.occupiedRooms, icon: UserCheck },
    { label: "Today's Check-ins", value: dash.todaysCheckIns.length, icon: CalendarCheck2 },
    { label: "Today's Check-outs", value: dash.todaysCheckOuts.length, icon: LogOut },
    { label: 'Bookings (Range)', value: dash.bookingsInRangeCount, icon: CalendarCheck2 },
    { label: 'Collected Revenue', value: money(dash.totalRevenue), icon: IndianRupee },
    { label: 'Pending Dues', value: money(dash.pendingPaymentsAmount), icon: Clock },
  ];

  const openNavItem = (item) => {
    if (item.screen === 'AdminModule') {
      navigation.navigate('AdminModule', { moduleId: item.moduleId });
    } else if (item.screen === 'AdminWebsiteCms') {
      navigation.navigate('AdminWebsiteCms', { section: item.section });
    } else {
      navigation.navigate(item.screen);
    }
  };

  return (
    <AdminShell
      navigation={navigation}
      activeKey="dashboard"
      title="Property Operations Dashboard"
      onSync={() => load(true, true)}
      syncing={busy || syncing}
    >
      {error ? <Notice tone="error">{error}</Notice> : null}

      <View style={[styles.execHeaderRow, isWide && styles.execHeaderRowWide]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.execEyebrow}>EXECUTIVE OVERVIEW</Text>
          <Text style={styles.execTitle}>Property Operations Dashboard</Text>
          <Text style={styles.execSub}>
            Live metrics derived from {propertyLabel} reservations, rooms, and folio ledger.
          </Text>
        </View>

        {canOperationsDashboard && (
          <View style={styles.dateFilterBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateFilterScroll}>
              {[
                { id: 'today', label: 'Today' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'month', label: 'This Month' },
                { id: 'custom', label: 'Custom' },
              ].map((f) => {
                const active = dateFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => setDateFilter(f.id)}
                    style={[styles.datePill, active && styles.datePillActive]}
                  >
                    <Text style={[styles.datePillText, active && styles.datePillTextActive]}>{f.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {dateFilter === 'custom' && (
              <View style={styles.customDateRow}>
                <View style={{ flex: 1, minWidth: 130 }}>
                  <DateField label="From" value={customStart} onChange={setCustomStart} />
                </View>
                <View style={{ flex: 1, minWidth: 130 }}>
                  <DateField label="To" value={customEnd} onChange={setCustomEnd} />
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {canOperationsDashboard ? (
        busy && !rawData.loaded ? (
          <Notice>Syncing live operations data from database…</Notice>
        ) : (
          <>
            <View style={styles.kpiGrid}>
              {kpiCards.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <View
                    key={kpi.label}
                    style={[styles.kpiCard, isTablet ? styles.kpiCardQuarter : styles.kpiCardHalf]}
                  >
                    <View style={styles.kpiTopRow}>
                      <Text style={styles.kpiLabel} numberOfLines={1}>{kpi.label}</Text>
                      <View style={styles.kpiIconBox}>
                        <Icon size={15} color="#8A6A33" />
                      </View>
                    </View>
                    <Text style={styles.kpiValue} numberOfLines={1}>{kpi.value}</Text>
                  </View>
                );
              })}
            </View>

            <View style={[styles.splitRow, isWide && styles.splitRowWide]}>
              <View style={isWide ? { flex: 7 } : undefined}>
                <RevenueBarChart data={dash.trendData} />
              </View>
              <View style={isWide ? { flex: 5 } : undefined}>
                <OccupancyLineChart data={dash.trendData} cancelledCount={dash.cancelledCount} />
              </View>
            </View>

            <View style={[styles.splitRow, isWide && styles.splitRowWide]}>
              <View style={[styles.panelCard, isWide && { flex: 1 }]}>
                <View style={styles.panelHeader}>
                  <Text style={styles.panelTitle}>Room Status Breakdown</Text>
                  {canRooms && (
                    <Pressable onPress={() => navigation.navigate('AdminModule', { moduleId: 'rooms' })}>
                      <Text style={styles.panelLink}>Manage Rooms</Text>
                    </Pressable>
                  )}
                </View>
                <View style={styles.panelBodyList}>
                  {dash.statusBreakdown.map((item) => (
                    <View key={item.status} style={styles.breakdownRow}>
                      <StatusChip label={item.status} tone={item.tone} />
                      <Text style={styles.breakdownCount}>{item.count}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={[styles.panelCard, isWide && { flex: 1 }]}>
                <View style={styles.panelHeader}>
                  <Text style={styles.panelTitle}>Today&rsquo;s Arrivals</Text>
                  {canBookings && (
                    <Pressable
                      onPress={() => navigation.navigate('AdminModule', { moduleId: 'frontdesk' })}
                      style={styles.panelLinkRow}
                    >
                      <Text style={styles.panelLink}>Front Desk</Text>
                      <ArrowRight size={12} color={colors.wine} />
                    </Pressable>
                  )}
                </View>
                {dash.todaysCheckIns.length === 0 ? (
                  <Text style={styles.emptyPanelText}>All today&rsquo;s arrivals have checked in.</Text>
                ) : (
                  <View style={styles.divideList}>
                    {dash.todaysCheckIns.map((b) => (
                      <View key={b.id} style={styles.opItemRow}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.opItemTitle}>{b.guestName}</Text>
                          <Text style={styles.opItemSub}>
                            {b.categoryName} · Room {b.roomNumbers.join(', ')}
                          </Text>
                        </View>
                        <StatusChip label={b.statusLabel} tone={DASH_STATUS_TONE[b.rawStatus] || 'neutral'} />
                      </View>
                    ))}
                  </View>
                )}
              </View>

              <View style={[styles.panelCard, isWide && { flex: 1 }]}>
                <View style={styles.panelHeader}>
                  <Text style={styles.panelTitle}>Today&rsquo;s Departures</Text>
                  {canBookings && (
                    <Pressable
                      onPress={() => navigation.navigate('AdminModule', { moduleId: 'frontdesk' })}
                      style={styles.panelLinkRow}
                    >
                      <Text style={styles.panelLink}>Check-out</Text>
                      <ArrowRight size={12} color={colors.wine} />
                    </Pressable>
                  )}
                </View>
                {dash.todaysCheckOuts.length === 0 ? (
                  <Text style={styles.emptyPanelText}>No pending departures remaining today.</Text>
                ) : (
                  <View style={styles.divideList}>
                    {dash.todaysCheckOuts.map((b) => (
                      <View key={b.id} style={styles.opItemRow}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.opItemTitle}>{b.guestName}</Text>
                          <Text style={styles.opItemSub}>
                            Room {b.roomNumbers.join(', ')} · Bal {money(b.balanceDue)}
                          </Text>
                        </View>
                        <StatusChip
                          label={b.paymentStatusLabel}
                          tone={DASH_STATUS_TONE[b.rawPaymentStatus] || 'amber'}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>

            <View style={[styles.splitRow, isWide && styles.splitRowWide]}>
              <View style={[styles.tableCard, isWide && { flex: 1 }]}>
                <View style={styles.tableCardHeader}>
                  <Text style={styles.panelTitle}>Recent Reservations</Text>
                  {canBookings && (
                    <Pressable onPress={() => navigation.navigate('AdminModule', { moduleId: 'bookings' })}>
                      <Text style={styles.panelLink}>Manage All</Text>
                    </Pressable>
                  )}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.tableInner}>
                    <View style={styles.tableHeadRow}>
                      <Text style={[styles.tableHeadCell, { width: 64 }]}>ID</Text>
                      <Text style={[styles.tableHeadCell, { width: 108 }]}>Guest</Text>
                      <Text style={[styles.tableHeadCell, { width: 92 }]}>Dates</Text>
                      <Text style={[styles.tableHeadCell, { width: 96 }]}>Status</Text>
                      <Text style={[styles.tableHeadCell, { width: 76, textAlign: 'right' }]}>Total</Text>
                    </View>
                    {dash.recentBookings.length === 0 ? (
                      <Text style={styles.emptyTableText}>No reservations recorded yet.</Text>
                    ) : (
                      dash.recentBookings.map((b) => (
                        <View key={b.id} style={styles.tableDataRow}>
                          <Text style={[styles.tableCellMono, { width: 64 }]}>{b.ticket}</Text>
                          <Text style={[styles.tableCellName, { width: 108 }]} numberOfLines={1}>{b.guestName}</Text>
                          <Text style={[styles.tableCellMuted, { width: 92 }]}>{b.checkIn}</Text>
                          <View style={{ width: 96, alignItems: 'flex-start' }}>
                            <StatusChip label={b.statusLabel} tone={DASH_STATUS_TONE[b.rawStatus] || 'neutral'} />
                          </View>
                          <Text style={[styles.tableCellAmt, { width: 76 }]}>{money(b.totalAmount)}</Text>
                        </View>
                      ))
                    )}
                  </View>
                </ScrollView>
              </View>

              <View style={[styles.tableCard, isWide && { flex: 1 }]}>
                <View style={styles.tableCardHeader}>
                  <Text style={styles.panelTitle}>Recent Transactions</Text>
                  {canPayments && (
                    <Pressable onPress={() => navigation.navigate('AdminModule', { moduleId: 'payments' })}>
                      <Text style={styles.panelLink}>Ledger</Text>
                    </Pressable>
                  )}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.tableInner}>
                    <View style={styles.tableHeadRow}>
                      <Text style={[styles.tableHeadCell, { width: 64 }]}>Ref</Text>
                      <Text style={[styles.tableHeadCell, { width: 108 }]}>Guest</Text>
                      <Text style={[styles.tableHeadCell, { width: 88 }]}>Method</Text>
                      <Text style={[styles.tableHeadCell, { width: 92 }]}>Status</Text>
                      <Text style={[styles.tableHeadCell, { width: 76, textAlign: 'right' }]}>Amount</Text>
                    </View>
                    {dash.recentTransactions.length === 0 ? (
                      <Text style={styles.emptyTableText}>No payment transactions recorded yet.</Text>
                    ) : (
                      dash.recentTransactions.map((p) => (
                        <View key={p.id} style={styles.tableDataRow}>
                          <Text style={[styles.tableCellMono, { width: 64 }]}>{p.ref}</Text>
                          <Text style={[styles.tableCellName, { width: 108 }]} numberOfLines={1}>{p.guestName}</Text>
                          <Text style={[styles.tableCellMuted, { width: 88 }]} numberOfLines={1}>{p.method}</Text>
                          <View style={{ width: 92, alignItems: 'flex-start' }}>
                            <StatusChip label={p.statusLabel} tone={DASH_STATUS_TONE[p.rawStatus] || 'neutral'} />
                          </View>
                          <Text style={[styles.tableCellAmt, { width: 76 }]}>{money(p.amount)}</Text>
                        </View>
                      ))
                    )}
                  </View>
                </ScrollView>
              </View>
            </View>
          </>
        )
      ) : (
        visibleGroups.map((group) => (
          <View key={group.label} style={{ marginTop: 14 }}>
            <Text style={styles.groupHeading}>{group.label.toUpperCase()}</Text>
            <View style={styles.moduleGrid}>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Pressable key={item.key} onPress={() => openNavItem(item)} style={styles.moduleTile}>
                    <View style={styles.moduleIconBox}>
                      <Icon size={16} color={colors.wine} />
                    </View>
                    <Text style={styles.moduleTileLabel} numberOfLines={2}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))
      )}

      {(session?.memberships?.length > 1 || session?.availableBranches?.length > 1) && (
        <View style={{ marginTop: 14 }}>
          <Button
            title="Switch Hotel Branch"
            secondary
            onPress={() => selectScope(session.activeMembership, null).then(() => navigation.navigate('SelectScope'))}
          />
        </View>
      )}
    </AdminShell>
  );
}

export function AdminModuleScreen({ navigation, route }) {
  const { moduleId } = route.params;
  const { session, liveEventCount } = useAuth();
  const meta = MODULE_META[moduleId] || { title: 'Module', subtitle: 'Operations module', editPerm: null };

  const permissions = useMemo(
    () => new Set((session?.activeMembership?.permissions || []).map((item) => item.toLowerCase())),
    [session?.activeMembership?.permissions]
  );
  const canEdit = useMemo(() => {
    const roleCode = String(session?.activeMembership?.role?.code || '').toUpperCase();
    if (roleCode === 'TENANT_OWNER' || roleCode === 'SUPER_ADMIN') return true;
    if (!meta.editPerm) return true;
    const required = Array.isArray(meta.editPerm) ? meta.editPerm : [meta.editPerm];
    return required.some((perm) => permissions.has(perm));
  }, [meta.editPerm, permissions, session?.activeMembership?.role?.code]);

  const [data, setData] = useState({});
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [activeModal, setActiveModal] = useState(null);
  const [form, setForm] = useState({});

  const load = useCallback(async (silent = false) => {
    if (!silent) setInitialLoading(true);
    setError('');
    try {
      const next = await loadModuleDataset(moduleId);
      setData(next);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setInitialLoading(false);
    }
  }, [moduleId]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setError('');
    setNotice('');
    try {
      const next = await loadModuleDataset(moduleId);
      setData(next);
      setNotice('Synced latest data.');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }, [moduleId]);

  useEffect(() => {
    setData({});
    setSearch('');
    setFilter(moduleId === 'frontdesk' ? 'ARRIVALS' : moduleId === 'payments' ? 'PAYMENTS' : 'ALL');
    setActiveModal(null);
    setForm({});
    setNotice('');
    load(false);
  }, [moduleId, session?.activeBranch?._id]);

  useEffect(() => {
    if (liveEventCount > 0) {
      load(true);
    }
  }, [liveEventCount, load]);

  const runAction = async (fn, successMsg = 'Saved.') => {
    setMutating(true);
    setError('');
    setNotice('');
    try {
      await fn();
      if (successMsg) setNotice(successMsg);
      load(true).catch(() => {});
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setMutating(false);
    }
  };

  const openForm = (name, initial = {}) => {
    setForm(initial);
    setActiveModal(name);
  };
  const closeForm = () => setActiveModal(null);

  const modalState = { activeModal, openForm, closeForm, form, setForm };
  const isOps = OPERATIONS_SET.has(moduleId);

  return (
    <AdminShell
      navigation={navigation}
      activeKey={moduleId}
      title={meta.title}
      subtitle={meta.subtitle}
      onSync={handleRefresh}
      syncing={refreshing || mutating}
    >
      <Title eyebrow="Workspace" subtitle={meta.subtitle}>{meta.title}</Title>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}

      {initialLoading && !Object.keys(data).length ? (
        <Notice>Loading {meta.title.toLowerCase()}…</Notice>
      ) : isOps ? (
        <AdminOperationsView
          moduleId={moduleId}
          data={data}
          helpers={staffApi}
          mutating={mutating}
          search={search}
          setSearch={setSearch}
          filter={filter}
          setFilter={setFilter}
          modalState={modalState}
          setModalState={openForm}
          runAction={runAction}
          canEdit={canEdit}
        />
      ) : (
        <AdminPropertyView
          moduleId={moduleId}
          data={data}
          helpers={staffApi}
          mutating={mutating}
          search={search}
          setSearch={setSearch}
          filter={filter}
          setFilter={setFilter}
          modalState={modalState}
          setModalState={openForm}
          runAction={runAction}
          canEdit={canEdit}
        />
      )}

      <View style={{ marginTop: 12 }}>
        <Button
          title={refreshing || mutating ? 'Syncing…' : 'Refresh'}
          secondary
          busy={refreshing}
          onPress={handleRefresh}
          disabled={mutating || refreshing}
        />
      </View>
    </AdminShell>
  );
}

export function AdminProfileScreen({ navigation }) {
  const { session, selectScope, logout } = useAuth();
  const [settingsTab, setSettingsTab] = useState('general');
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    currency: 'INR',
    gstRate: '12',
    autoAssignRooms: true,
    requireAdvancePercent: '25',
    invoicePrefix: 'INV',
    cancellationPolicy: '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const canEditSettings = useMemo(() => {
    const roleCode = String(session?.activeMembership?.role?.code || '').toUpperCase();
    if (roleCode === 'TENANT_OWNER' || roleCode === 'SUPER_ADMIN') return true;
    const perms = new Set((session?.activeMembership?.permissions || []).map((p) => p.toLowerCase()));
    return perms.has('hotel.manage') || perms.has('tenant.update');
  }, [session?.activeMembership]);

  useEffect(() => {
    staffApi.hotelProfiles().then((res) => {
      const p = (res?.profiles || res?.hotelProfiles || [])[0] || null;
      if (p) {
        setProfile(p);
        setForm({
          currency: p.settings?.currency || 'INR',
          gstRate: String(p.gstRate ?? p.settings?.gstRate ?? 12),
          autoAssignRooms: p.settings?.autoAssignRooms ?? true,
          requireAdvancePercent: String(p.settings?.requireAdvancePercent ?? 25),
          invoicePrefix: p.settings?.invoicePrefix || 'INV',
          cancellationPolicy: p.policies?.cancellation || '',
        });
      }
    }).catch(() => {});
  }, [session?.activeBranch?._id]);

  const saveSettings = async () => {
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await staffApi.saveHotelProfile({
        hotelName: profile?.hotelName || profile?.name || session?.activeBranch?.name || 'Hotel',
        gstRate: form.gstRate !== '' ? Number(form.gstRate) : 12,
        settings: {
          ...(profile?.settings || {}),
          currency: form.currency,
          gstRate: form.gstRate !== '' ? Number(form.gstRate) : 12,
          autoAssignRooms: Boolean(form.autoAssignRooms),
          requireAdvancePercent: Number(form.requireAdvancePercent || 0),
          invoicePrefix: form.invoicePrefix || 'INV',
        },
        policies: {
          ...(profile?.policies || {}),
          cancellation: form.cancellationPolicy,
        },
      });
      setMsg('Property settings saved to MongoDB.');
    } catch (e) {
      setErr(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell navigation={navigation} activeKey="settings" title="Settings" subtitle={session?.activeMembership?.tenant?.name}>
      <Title eyebrow={session?.activeMembership?.role?.name || 'Hotel Staff'} subtitle={session?.activeMembership?.tenant?.name}>
        {session?.user?.name || 'Staff profile'}
      </Title>
      <Card>
        <Text style={styles.rowTitle}>{session?.user?.email}</Text>
        <Text style={styles.muted}>Branch: {session?.activeBranch?.name || 'Assigned Tenant Scope'}</Text>
        <Text style={styles.muted}>Permissions synced: {(session?.activeMembership?.permissions || []).length}</Text>
      </Card>

      {canEditSettings && (
        <Card>
          <Text style={styles.groupHeading}>PROPERTY SETTINGS</Text>
          <View style={styles.settingsTabRow}>
            {[
              { id: 'general', label: 'General & Tax' },
              { id: 'booking', label: 'Booking Policy' },
              { id: 'invoice', label: 'Invoices' },
            ].map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setSettingsTab(t.id)}
                style={[styles.settingsTabPill, settingsTab === t.id && styles.settingsTabPillActive]}
              >
                <Text style={[styles.settingsTabText, settingsTab === t.id && styles.settingsTabTextActive]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          {err ? <Notice tone="error">{err}</Notice> : null}
          {msg ? <Notice>{msg}</Notice> : null}

          {settingsTab === 'general' && (
            <>
              <Field label="Currency (INR / USD)" value={form.currency} onChangeText={(v) => setForm({ ...form, currency: v })} />
              <Field label="Default GST Rate (%)" value={form.gstRate} onChangeText={(v) => setForm({ ...form, gstRate: v })} keyboardType="number-pad" />
            </>
          )}

          {settingsTab === 'booking' && (
            <>
              <Pressable
                onPress={() => setForm({ ...form, autoAssignRooms: !form.autoAssignRooms })}
                style={styles.toggleRow}
              >
                <Text style={styles.toggleLabel}>Auto-assign available rooms on booking</Text>
                <Text style={styles.toggleState}>{form.autoAssignRooms ? 'ON' : 'OFF'}</Text>
              </Pressable>
              <Field label="Minimum Advance Deposit (%)" value={form.requireAdvancePercent} onChangeText={(v) => setForm({ ...form, requireAdvancePercent: v })} keyboardType="number-pad" />
              <Field label="Standard Cancellation Policy" value={form.cancellationPolicy} onChangeText={(v) => setForm({ ...form, cancellationPolicy: v })} multiline />
            </>
          )}

          {settingsTab === 'invoice' && (
            <Field label="Invoice Prefix" value={form.invoicePrefix} onChangeText={(v) => setForm({ ...form, invoicePrefix: v })} autoCapitalize="characters" />
          )}

          <Button title={busy ? 'Saving…' : 'Save Settings'} compact busy={busy} onPress={saveSettings} />
        </Card>
      )}

      {(session?.memberships?.length > 1 || session?.availableBranches?.length > 1) && (
        <Button title="Switch Hotel Branch" secondary onPress={() => selectScope(session.activeMembership, null).then(() => navigation.navigate('SelectScope'))} />
      )}
      <View style={{ marginTop: 8 }}>
        <Button title="Sign Out" onPress={logout} />
      </View>
    </AdminShell>
  );
}

export function LoadingScreen() {
  return (
    <SafeAreaView style={styles.loader}>
      <ActivityIndicator color={colors.wine} size="large" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  execHeaderRow: { gap: 12, marginBottom: 16 },
  execHeaderRowWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  execEyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.3, color: '#8A6A33' },
  execTitle: { fontFamily: typography.heading, fontSize: 26, fontWeight: '600', color: '#1C1917', marginTop: 2 },
  execSub: { fontFamily: typography.sans, fontSize: 13, color: '#6B655C', marginTop: 3 },
  dateFilterBar: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#E6E0D4', borderRadius: radius.lg, padding: 6, gap: 8 },
  dateFilterScroll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  datePill: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.md },
  datePillActive: { backgroundColor: colors.wine },
  datePillText: { fontSize: 12, fontWeight: '600', color: '#57534E' },
  datePillTextActive: { color: colors.white },
  customDateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 4 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  kpiCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#E6E0D4', borderRadius: radius.lg, padding: 16, justifyContent: 'space-between', flexGrow: 1 },
  kpiCardQuarter: { flexBasis: '23%', minWidth: 170 },
  kpiCardHalf: { flexBasis: '47%', minWidth: 145 },
  kpiTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: '#6B655C', flex: 1 },
  kpiIconBox: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FAF4EB', alignItems: 'center', justifyContent: 'center' },
  kpiValue: { marginTop: 10, fontFamily: typography.heading, fontSize: 24, fontWeight: '600', color: '#1C1917' },
  splitRow: { gap: 14, marginBottom: 16 },
  splitRowWide: { flexDirection: 'row', alignItems: 'stretch' },
  panelCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#E6E0D4', borderRadius: radius.lg, padding: 16, gap: 12 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  panelTitle: { fontFamily: typography.heading, fontSize: 18, fontWeight: '600', color: '#1C1917' },
  panelLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  panelLink: { fontSize: 12, fontWeight: '700', color: colors.wine },
  panelBodyList: { gap: 10 },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  breakdownCount: { fontSize: 13, fontWeight: '700', color: '#1C1917' },
  emptyPanelText: { fontSize: 12, color: '#6B655C', lineHeight: 18 },
  divideList: { gap: 0 },
  opItemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#EFECE4' },
  opItemTitle: { fontSize: 13, fontWeight: '600', color: '#1C1917' },
  opItemSub: { fontSize: 11, color: '#6B655C', marginTop: 2 },
  tableCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#E6E0D4', borderRadius: radius.lg, overflow: 'hidden' },
  tableCardHeader: { paddingHorizontal: 16, paddingVertical: 13, backgroundColor: '#FAF8F4', borderBottomWidth: 1, borderBottomColor: '#E6E0D4', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tableInner: { minWidth: 440, width: '100%' },
  tableHeadRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FAF8F4', borderBottomWidth: 1, borderBottomColor: '#EFECE4', paddingHorizontal: 14, paddingVertical: 9 },
  tableHeadCell: { fontSize: 11, fontWeight: '600', color: '#6B655C' },
  tableDataRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EFECE4' },
  tableCellMono: { fontSize: 12, fontWeight: '700', color: colors.wine },
  tableCellName: { fontSize: 13, fontWeight: '600', color: '#1C1917', paddingRight: 6 },
  tableCellMuted: { fontSize: 12, color: '#6B655C' },
  tableCellAmt: { fontSize: 12, fontWeight: '700', color: '#1C1917', textAlign: 'right' },
  emptyTableText: { fontSize: 12, color: '#6B655C', padding: 14 },
  groupHeading: { color: '#8A6A33', fontSize: 10, fontWeight: '700', letterSpacing: 1.4, marginBottom: 8 },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moduleTile: { flexBasis: '31%', flexGrow: 1, minWidth: 100, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 10, gap: 6 },
  moduleIconBox: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#F7ECEE', alignItems: 'center', justifyContent: 'center' },
  moduleTileLabel: { color: colors.ink, fontFamily: typography.sansBold, fontSize: 12, fontWeight: '700' },
  settingsTabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  settingsTabPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  settingsTabPillActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  settingsTabText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  settingsTabTextActive: { color: colors.white },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  toggleLabel: { color: colors.ink, fontSize: 13, flex: 1, paddingRight: 8 },
  toggleState: { color: colors.wine, fontSize: 12, fontWeight: '700' },
  rowTitle: { color: colors.ink, fontFamily: typography.display, fontSize: 19, fontWeight: '600' },
  muted: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, lineHeight: 18, marginTop: 4 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
});
