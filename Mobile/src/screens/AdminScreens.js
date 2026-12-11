import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { staffApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { colors, radius, space, typography } from '../theme';
import { Button, Card, Field, HotelImage, Notice, Title } from '../components/ui';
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
      const p = (res?.hotelProfiles || [])[0] || null;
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
