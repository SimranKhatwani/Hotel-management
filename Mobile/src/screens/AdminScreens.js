import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { staffApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { colors, radius, space, typography } from '../theme';
import { Button, Card, HotelImage, Notice, Title } from '../components/ui';
import { hotelImages } from '../assets/hotelImages';
import AdminShell, { ADMIN_NAV_GROUPS, canAccessAdminItem } from '../components/AdminShell';
import { AdminOperationsView } from './AdminOperationsViews';
import { AdminPropertyView } from './AdminPropertyViews';
import { money } from './adminShared';

const MODULE_META = {
  frontdesk: { title: 'Front Desk', subtitle: 'Arrivals, departures & guest check-in/out', editPerm: 'booking.edit' },
  bookings: { title: 'Reservations', subtitle: 'Bookings, room allocations & walk-ins', editPerm: 'booking.edit' },
  inventory: { title: 'Room Inventory', subtitle: '10-day allocation matrix & booking windows', editPerm: 'room.edit' },
  housekeeping: { title: 'Housekeeping', subtitle: 'Room cleaning & inspection tasks', editPerm: 'housekeeping.edit' },
  maintenance: { title: 'Maintenance', subtitle: 'Engineering repairs & room blocks', editPerm: 'maintenance.edit' },
  'hotel-profile': { title: 'Hotel Profile', subtitle: 'Property identity, policies & publish status', editPerm: 'hotel.edit' },
  'room-categories': { title: 'Room Categories', subtitle: 'Categories, occupancy, tariffs & room count', editPerm: 'room.edit' },
  rooms: { title: 'Rooms', subtitle: 'Room directory, availability & upkeep status', editPerm: 'room.edit' },
  pricing: { title: 'Rate & Pricing', subtitle: 'Seasonal pricing & weekend adjustments', editPerm: 'rate.edit' },
  coupons: { title: 'Coupons & Offers', subtitle: 'Promotional codes & redemption limits', editPerm: 'coupon.edit' },
  guests: { title: 'Guests / CRM', subtitle: 'Guest profiles, preferences & VIP tier', editPerm: 'guest.edit' },
  payments: { title: 'Payments & Billing', subtitle: 'Collections, payment modes & GST invoices', editPerm: 'payment.create' },
  folios: { title: 'Guest Folios', subtitle: 'Open folios, extra charges & settlement', editPerm: 'folio.edit' },
  restaurant: { title: 'Restaurant & Dining', subtitle: 'Dining & room service orders', editPerm: 'service.edit' },
  services: { title: 'Guest Services', subtitle: 'Ancillary hotel services catalog', editPerm: 'service.edit' },
  reports: { title: 'Reports & Analytics', subtitle: 'Live revenue, bookings & occupancy KPIs', editPerm: null },
  staff: { title: 'Staff Management', subtitle: 'Team members & role assignments', editPerm: 'staff.manage' },
  notifications: { title: 'Notifications', subtitle: 'Operational alerts & front desk updates', editPerm: null },
};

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
      return { requests: reqRes.requests || [], rooms: roomsRes.rooms || [] };
    }
    case 'hotel-profile': {
      const res = await staffApi.hotelProfiles();
      return { profile: (res.hotelProfiles || [])[0] || null };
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
    case 'restaurant':
    case 'services': {
      const [servRes, ordRes, tableRes, bookingsRes] = await Promise.all([
        staffApi.services(),
        staffApi.serviceOrders(),
        moduleId === 'restaurant' ? staffApi.tableReservations().catch(() => ({ reservations: [] })) : Promise.resolve({ reservations: [] }),
        staffApi.bookings(),
      ]);
      return {
        services: servRes.services || [],
        orders: ordRes.orders || [],
        tableReservations: tableRes.reservations || [],
        bookings: bookingsRes.bookings || [],
      };
    }
    case 'reports': {
      const res = await staffApi.dashboard();
      return { kpis: res.kpis || {}, bookingsByStatus: res.bookingsByStatus || {} };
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

export function AdminHomeScreen({ navigation }) {
  const { session, selectScope } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const permissions = useMemo(
    () => new Set((session?.activeMembership?.permissions || []).map((item) => item.toLowerCase())),
    [session?.activeMembership?.permissions]
  );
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

  const load = useCallback(async (silent = false) => {
    if (!silent) setBusy(true);
    setError('');
    try {
      setDashboard(await staffApi.dashboard());
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    load(Boolean(dashboard));
  }, [session?.activeMembership?.membershipId, session?.activeBranch?._id]);

  const kpis = dashboard?.kpis || {};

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
      title="Operations Dashboard"
      subtitle={session?.activeBranch?.name || session?.activeMembership?.tenant?.name || 'Property Console'}
    >
      <View style={styles.heroCard}>
        <HotelImage uri={hotelImages.jaipur} style={StyleSheet.absoluteFill} fallback="OPERATIONS" />
        <View style={styles.heroShade} />
        <View style={styles.heroContent}>
          <Text style={styles.heroGreeting}>Good day, {session?.user?.name?.split(' ')[0] || 'Team'}.</Text>
          <Text style={styles.heroRole}>{session?.activeMembership?.role?.name || 'Hotel Staff'}</Text>
        </View>
      </View>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <Title eyebrow="Live Snapshot" subtitle="Real-time metrics across bookings, front desk, rooms & folios.">
        Operations Overview
      </Title>

      {busy && !dashboard ? (
        <Notice>Loading operations data…</Notice>
      ) : (
        <View style={styles.metrics}>
          <Card style={styles.metric}><Text style={styles.metricValue}>{kpis.totalBookings ?? 0}</Text><Text style={styles.metricLabel}>Bookings</Text></Card>
          <Card style={styles.metric}><Text style={styles.metricValue}>{money(kpis.revenueCollected)}</Text><Text style={styles.metricLabel}>Collected</Text></Card>
          <Card style={styles.metric}><Text style={styles.metricValue}>{kpis.totalRooms ?? 0}</Text><Text style={styles.metricLabel}>Rooms</Text></Card>
          <Card style={styles.metric}><Text style={styles.metricValue}>{kpis.openFolios ?? 0}</Text><Text style={styles.metricLabel}>Open Folios</Text></Card>
          <Card style={styles.metric}><Text style={styles.metricValue}>{kpis.todayArrivals ?? 0}</Text><Text style={styles.metricLabel}>Arrivals Today</Text></Card>
          <Card style={styles.metric}><Text style={styles.metricValue}>{kpis.todayDepartures ?? 0}</Text><Text style={styles.metricLabel}>Departures Today</Text></Card>
          <Card style={styles.metric}><Text style={styles.metricValue}>{kpis.pendingHousekeepingTasks ?? 0}</Text><Text style={styles.metricLabel}>Housekeeping Pending</Text></Card>
          <Card style={styles.metric}><Text style={styles.metricValue}>{kpis.totalGuests ?? 0}</Text><Text style={styles.metricLabel}>Guests</Text></Card>
        </View>
      )}

      {visibleGroups.map((group) => (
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
      ))}

      {(session?.memberships?.length > 1 || session?.availableBranches?.length > 1) && (
        <View style={{ marginTop: 12 }}>
          <Button
            title="Switch Hotel Branch"
            secondary
            onPress={() => selectScope(session.activeMembership, null).then(() => navigation.navigate('SelectScope'))}
          />
        </View>
      )}
      <View style={{ marginTop: 8 }}>
        <Button title={busy ? 'Refreshing…' : 'Refresh Dashboard'} secondary onPress={() => load(Boolean(dashboard))} busy={busy} />
      </View>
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
  const canEdit = !meta.editPerm || permissions.has(meta.editPerm);

  const [data, setData] = useState({});
  const [initialLoading, setInitialLoading] = useState(true);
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
      await load(true);
      if (successMsg) setNotice(successMsg);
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
        <Button title={mutating ? 'Syncing…' : 'Refresh'} secondary onPress={() => load(true)} disabled={mutating} />
      </View>
    </AdminShell>
  );
}

export function AdminProfileScreen({ navigation }) {
  const { session, selectScope, logout } = useAuth();
  return (
    <AdminShell navigation={navigation} activeKey="settings" title="Profile & Settings" subtitle={session?.activeMembership?.tenant?.name}>
      <Title eyebrow={session?.activeMembership?.role?.name || 'Hotel Staff'} subtitle={session?.activeMembership?.tenant?.name}>
        {session?.user?.name || 'Staff profile'}
      </Title>
      <Card>
        <Text style={styles.rowTitle}>{session?.user?.email}</Text>
        <Text style={styles.muted}>Branch: {session?.activeBranch?.name || 'Assigned Tenant Scope'}</Text>
        <Text style={styles.muted}>Permissions synced: {(session?.activeMembership?.permissions || []).length}</Text>
      </Card>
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
  heroCard: { height: 150, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end', marginBottom: 16 },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(28, 18, 16, 0.45)' },
  heroContent: { padding: 16 },
  heroGreeting: { color: colors.white, fontFamily: typography.heading, fontSize: 25, fontWeight: '500' },
  heroRole: { color: colors.brass, fontFamily: typography.sans, fontSize: 12, fontWeight: '700', marginTop: 3 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: { flexBasis: '48%', flexGrow: 1, marginBottom: 0 },
  metricValue: { color: colors.wine, fontFamily: typography.display, fontSize: 24, fontWeight: '600' },
  metricLabel: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, marginTop: 3 },
  groupHeading: { color: '#8A6A33', fontSize: 10, fontWeight: '700', letterSpacing: 1.4, marginBottom: 8 },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moduleTile: { flexBasis: '31%', flexGrow: 1, minWidth: 100, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 10, gap: 6 },
  moduleIconBox: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#F7ECEE', alignItems: 'center', justifyContent: 'center' },
  moduleTileLabel: { color: colors.ink, fontFamily: typography.sansBold, fontSize: 12, fontWeight: '700' },
  rowTitle: { color: colors.ink, fontFamily: typography.display, fontSize: 19, fontWeight: '600' },
  muted: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, lineHeight: 18, marginTop: 4 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
});
