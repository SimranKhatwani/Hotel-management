import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { staffApi, hotelApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { isValidMobileNumber, sanitizeMobileNumber } from '../utils/inputValidation';
import { colors, radius, space, typography } from '../theme';
import { Button, Card, Field, HotelImage, LinkButton, Notice, Page, Title } from '../components/ui';
import { hotelImages } from '../assets/hotelImages';

const modules = [
  { id: 'bookings', label: 'Bookings', permission: 'booking.view', load: () => staffApi.bookings(), rows: ['bookings'] },
  { id: 'frontdesk', label: 'Front desk', permission: 'booking.view', load: () => staffApi.arrivals(), rows: ['arrivals', 'bookings'] },
  { id: 'guests', label: 'Guest management', permission: 'guest.view', load: () => staffApi.guests(), rows: ['guests'] },
  { id: 'rooms', label: 'Rooms & availability', permission: 'room.view', load: () => staffApi.rooms(), rows: ['rooms'] },
  { id: 'housekeeping', label: 'Housekeeping', permission: 'housekeeping.view', load: () => staffApi.housekeeping(), rows: ['tasks'] },
  { id: 'maintenance', label: 'Maintenance', permission: 'maintenance.view', load: () => staffApi.maintenance(), rows: ['requests'] },
  { id: 'services', label: 'Service orders', permission: 'service.view', load: () => staffApi.serviceOrders(), rows: ['orders', 'serviceOrders'] },
  { id: 'payments', label: 'Payments', permission: 'payment.view', load: () => staffApi.payments(), rows: ['payments'] },
  { id: 'folios', label: 'Folios', permission: 'folio.view', load: () => staffApi.folios(), rows: ['folios'] },
  { id: 'notifications', label: 'Notifications', permission: 'notification.view', load: () => staffApi.notifications(), rows: ['notifications'] },
];

const asArray = (value) => Array.isArray(value) ? value : [];
const idOf = (item) => item?._id || item?.id;
const humanize = (value) => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export function AdminHomeScreen({ navigation }) {
  const { session, logout } = useAuth();
  const permissions = session?.activeMembership?.permissions || [];
  const allowed = useMemo(() => new Set(permissions.map((item) => item.toLowerCase())), [permissions]);
  const visibleModules = modules.filter((item) => allowed.has(item.permission));
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadDashboard() {
    if (!allowed.has('reports.view')) return;
    setBusy(true); setError('');
    try { setDashboard(await staffApi.dashboard()); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => { loadDashboard(); }, [session?.activeMembership?.membershipId]);

  const kpis = dashboard ? [
    ['Guests', dashboard.totalGuests],
    ['Collected', `₹${Number(dashboard.revenue?.grossCollected || 0).toLocaleString('en-IN')}`],
    ['Open folios', dashboard.outstandingDues?.openFolios || 0],
    ['Rooms', (dashboard.roomsByStatus || []).reduce((sum, item) => sum + Number(item.count || 0), 0)],
  ] : [];

  return <Page>
    <View style={styles.adminMasthead}>
      <HotelImage uri={hotelImages.jaipur} style={StyleSheet.absoluteFill} fallback="AURELIA PALACES" />
      <View style={styles.adminShade} />
      <Text style={styles.adminEyebrow}>{session?.activeMembership?.tenant?.name || 'HOTEL OPERATIONS'}</Text>
      <Text style={styles.adminTitle}>Good day, {session?.user?.name?.split(' ')[0] || 'Team'}.</Text>
      <Text style={styles.adminSubtitle}>{session?.activeBranch?.name || session?.activeMembership?.role?.name || 'Authorized workspace'}</Text>
    </View>
    {allowed.has('reports.view') ? <>
      <Title eyebrow="Today">Operations overview</Title>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!dashboard && !busy && <Notice>Dashboard metrics are not available right now.</Notice>}
      <View style={styles.kpiGrid}>{kpis.map(([label, value]) => <Card key={label} style={styles.kpi}><Text style={styles.kpiValue}>{value}</Text><Text style={styles.kpiLabel}>{label}</Text></Card>)}</View>
      {!!dashboard?.bookingsByStatus?.length && <Card><Text style={styles.cardHeading}>Bookings by status</Text>{dashboard.bookingsByStatus.map((row) => <Text style={styles.bodyText} key={row._id}>{humanize(row._id)}  ·  {row.count}</Text>)}</Card>}
      {!!dashboard?.housekeepingByStatus?.length && <Card><Text style={styles.cardHeading}>Housekeeping</Text>{dashboard.housekeepingByStatus.map((row) => <Text style={styles.bodyText} key={row._id}>{humanize(row._id)}  ·  {row.count}</Text>)}</Card>}
    </> : <Notice>Your role does not include reports.view. Operational modules below are still available according to assigned permissions.</Notice>}
    <Title eyebrow="Workspace">Your modules</Title>
    {!visibleModules.length && <Notice>No operational modules are assigned to this membership.</Notice>}
    <View style={styles.moduleGrid}>{visibleModules.map((item) => <Pressable key={item.id} onPress={() => navigation.navigate('AdminModule', { moduleId: item.id })} style={styles.moduleButton}>
      <Text style={styles.moduleLabel}>{item.label}</Text><Text style={styles.moduleArrow}>›</Text>
    </Pressable>)}</View>
    <Button title="Profile & settings" secondary onPress={() => navigation.navigate('AdminProfile')} />
    <Button title="Sign out" secondary onPress={logout} />
  </Page>;
}

export function AdminModuleScreen({ route }) {
  const { session } = useAuth();
  const module = modules.find((item) => item.id === route.params?.moduleId);
  const allowed = new Set((session?.activeMembership?.permissions || []).map((item) => item.toLowerCase()));
  const [rows, setRows] = useState([]);
  const [mode, setMode] = useState('arrivals');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!module || !allowed.has(module.permission)) return;
    setBusy(true); setError('');
    try {
      let result;
      if (module.id === 'frontdesk') result = mode === 'departures' ? await staffApi.departures() : await staffApi.arrivals();
      else result = await module.load();
      const items = Array.isArray(result) ? result : module.rows.flatMap((key) => asArray(result?.[key]));
      setRows(items);
    } catch (e) { setRows([]); setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  useEffect(() => { load(); }, [module?.id, mode, session?.activeMembership?.membershipId]);

  if (!module || !allowed.has(module.permission)) return <Page><Title>Access unavailable</Title><Notice tone="error">This module is not assigned to the active role. The server independently checks every API request.</Notice></Page>;

  async function updateTask(item) {
    const id = idOf(item);
    const status = module.id === 'housekeeping'
      ? (item.status === 'IN_PROGRESS' ? 'COMPLETED' : 'IN_PROGRESS')
      : (item.status === 'IN_PROGRESS' ? 'COMPLETED' : 'IN_PROGRESS');
    setBusy(true); setError('');
    try {
      if (module.id === 'housekeeping') await staffApi.updateHousekeepingStatus(id, status);
      else await staffApi.updateMaintenanceStatus(id, status);
      await load();
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  function runFrontdeskAction(item, action) {
    const label = action === 'checkin' ? 'Check in' : 'Check out';
    Alert.alert(`${label} guest?`, `Confirm this ${label.toLowerCase()} through the front desk workflow.`, [
      { text: 'Not now', style: 'cancel' },
      { text: label, onPress: async () => {
        setBusy(true); setError('');
        try {
          if (action === 'checkin') await staffApi.checkIn(idOf(item));
          else await staffApi.checkOut(idOf(item));
          await load();
        } catch (e) { setError(getErrorMessage(e)); }
        finally { setBusy(false); }
      } },
    ]);
  }

  const canManageHousekeeping = allowed.has('housekeeping.manage');
  const canManageMaintenance = allowed.has('maintenance.manage');
  const canCheckIn = allowed.has('frontdesk.checkin');
  const canCheckOut = allowed.has('frontdesk.checkout');

  return <Page>
    <Title eyebrow="Authorized module">{module.label}</Title>
    {module.id === 'frontdesk' && <View style={styles.moduleTabs}>
      <Pressable onPress={() => setMode('arrivals')} style={[styles.moduleTab, mode === 'arrivals' && styles.moduleTabActive]}><Text style={styles.moduleTabText}>Arrivals</Text></Pressable>
      <Pressable onPress={() => setMode('departures')} style={[styles.moduleTab, mode === 'departures' && styles.moduleTabActive]}><Text style={styles.moduleTabText}>Departures</Text></Pressable>
    </View>}
    {error ? <Notice tone="error">{error}</Notice> : null}
    {busy && <Notice>Loading operational records…</Notice>}
    {!rows.length && !busy && !error && <Notice>No records are available in this view.</Notice>}
    {rows.map((item, index) => {
      const guestName = item.guest?.name || item.guestName || item.name || 'Record';
      const roomName = item.room?.roomNumber || item.roomNumber || item.number || '';
      const dateText = item.checkIn ? `${new Date(item.checkIn).toLocaleDateString()} – ${new Date(item.checkOut).toLocaleDateString()}` : '';
      const status = item.status || item.bookingStatus || item.paymentStatus || 'ACTIVE';
      const manageable = module.id === 'housekeeping' ? canManageHousekeeping : module.id === 'maintenance' ? canManageMaintenance : false;
      return <Card key={idOf(item) || index}>
        <Text style={styles.cardHeading}>{guestName}{roomName ? ` · Room ${roomName}` : ''}</Text>
        {!!item.issue && <Text style={styles.bodyText}>{item.issue}</Text>}
        {!!item.description && <Text style={styles.bodyText}>{item.description}</Text>}
        {!!dateText && <Text style={styles.bodyText}>{dateText}</Text>}
        <Text style={styles.recordStatus}>{humanize(status)}{item.priority ? `  ·  ${humanize(item.priority)}` : ''}</Text>
        {manageable && !['COMPLETED', 'CANCELLED'].includes(String(status).toUpperCase()) && <Button title={status === 'IN_PROGRESS' ? 'Mark completed' : 'Start task'} compact onPress={() => updateTask(item)} busy={busy} />}
        {module.id === 'frontdesk' && mode === 'arrivals' && canCheckIn && <Button title="Check in" compact onPress={() => runFrontdeskAction(item, 'checkin')} busy={busy} />}
        {module.id === 'frontdesk' && mode === 'departures' && canCheckOut && <Button title="Check out" compact onPress={() => runFrontdeskAction(item, 'checkout')} busy={busy} />}
      </Card>;
    })}
    <Button title={busy ? 'Refreshing…' : 'Refresh'} secondary onPress={load} busy={busy} />
  </Page>;
}

export function AdminProfileScreen() {
  const { session, logout } = useAuth();
  const [form, setForm] = useState({ name: session?.user?.name || '', phone: session?.user?.phone || '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!isValidMobileNumber(sanitizeMobileNumber(form.phone), true)) {
      setError('Enter a mobile number with exactly 10 digits, or leave it blank.');
      return;
    }
    setBusy(true); setError(''); setMessage('');
    try { await hotelApi.updateProfile({ ...form, phone: sanitizeMobileNumber(form.phone) || null }); setMessage('Profile updated.'); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  return <Page>
    <Title eyebrow="Staff account">Profile & settings</Title>
    <Card><Text style={styles.cardHeading}>{session?.activeMembership?.tenant?.name}</Text><Text style={styles.bodyText}>{session?.activeMembership?.role?.name} · {session?.activeBranch?.name || 'All assigned branches'}</Text><Text style={styles.bodyText}>{session?.user?.email}</Text></Card>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {message ? <Notice>{message}</Notice> : null}
    <Field label="Name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
    <Field label="Mobile" value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} keyboardType="phone-pad" />
    <Button title="Save profile" onPress={save} busy={busy} />
    <Button title="Sign out" secondary onPress={logout} />
  </Page>;
}

export function LoadingScreen() {
  return <Page style={styles.splash}><Text style={styles.splashMark}>A</Text><Text style={styles.splashName}>AURELIA</Text><Text style={styles.splashCaption}>HOTEL COLLECTION</Text></Page>;
}

const styles = StyleSheet.create({
  adminMasthead: { minHeight: 178, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.wine, padding: 19, marginHorizontal: -space.md, marginTop: -space.md, marginBottom: 22 },
  adminShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 20, 23, 0.6)' },
  adminEyebrow: { color: colors.brass, fontFamily: typography.sans, fontSize: 9, fontWeight: '700', letterSpacing: 1.4 },
  adminTitle: { color: colors.white, fontFamily: typography.display, fontSize: 29, fontWeight: '600', marginTop: 6 },
  adminSubtitle: { color: '#F1E8DE', fontFamily: typography.sans, fontSize: 11, marginTop: 4 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  kpi: { width: '48%', marginBottom: 0, borderTopColor: colors.brass, borderTopWidth: 2 },
  kpiValue: { color: colors.wine, fontFamily: typography.display, fontSize: 24, fontWeight: '600' },
  kpiLabel: { color: colors.muted, fontFamily: typography.sans, fontSize: 10, marginTop: 4 },
  moduleGrid: { gap: 8, marginBottom: 12 },
  moduleButton: { minHeight: 52, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  moduleLabel: { color: colors.ink, fontFamily: typography.sans, fontSize: 12, fontWeight: '700' },
  moduleArrow: { color: colors.wine, fontFamily: typography.display, fontSize: 24 },
  cardHeading: { color: colors.ink, fontFamily: typography.display, fontSize: 19, fontWeight: '600', marginBottom: 5 },
  bodyText: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, lineHeight: 19, marginTop: 3 },
  recordStatus: { color: colors.green, fontFamily: typography.sans, fontWeight: '700', fontSize: 10, marginTop: 10 },
  moduleTabs: { flexDirection: 'row', marginBottom: 12, gap: 8 },
  moduleTab: { flex: 1, minHeight: 40, backgroundColor: colors.sand, justifyContent: 'center', alignItems: 'center', borderRadius: radius.sm },
  moduleTabActive: { backgroundColor: colors.wine },
  moduleTabText: { color: colors.ink, fontFamily: typography.sans, fontWeight: '700', fontSize: 11 },
  splash: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  splashMark: { color: colors.brass, backgroundColor: colors.wine, width: 64, height: 64, textAlign: 'center', textAlignVertical: 'center', fontSize: 38, marginBottom: 12 },
  splashName: { color: colors.wine, fontSize: 19, fontWeight: '800', letterSpacing: 4 },
  splashCaption: { color: colors.muted, fontSize: 9, letterSpacing: 2, marginTop: 6 },
});