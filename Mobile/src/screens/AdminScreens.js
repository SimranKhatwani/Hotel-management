import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { staffApi, hotelApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { isValidMobileNumber, sanitizeMobileNumber } from '../utils/inputValidation';
import { colors, radius, typography } from '../theme';
import AdminShell from '../components/AdminShell';
import { Button, Card, Field, Notice, Page, Title } from '../components/ui';

const MODULE_DEFINITIONS = {
  frontdesk: { label: 'Front Desk', permission: 'booking.view', load: () => staffApi.arrivals(), rows: ['arrivals', 'bookings'] },
  bookings: { label: 'Reservations', permission: 'booking.view', load: () => staffApi.bookings({ limit: 50 }), rows: ['bookings'] },
  inventory: { label: 'Room Inventory', permission: 'room.view', load: () => staffApi.rooms(), rows: ['rooms'] },
  housekeeping: { label: 'Housekeeping', permission: 'housekeeping.view', load: () => staffApi.housekeeping(), rows: ['tasks'] },
  maintenance: { label: 'Maintenance', permission: 'maintenance.view', load: () => staffApi.maintenance(), rows: ['requests', 'maintenanceRequests'] },
  'hotel-profile': { label: 'Hotel Profile', permission: 'hotel.view', load: () => staffApi.hotelProfiles(), rows: ['profiles'] },
  'room-categories': { label: 'Room Categories', permission: 'room.view', load: () => staffApi.roomCategories(), rows: ['categories'] },
  rooms: { label: 'Rooms', permission: 'room.view', load: () => staffApi.rooms(), rows: ['rooms'] },
  pricing: { label: 'Rate & Pricing', permission: 'rate.view', load: () => staffApi.rates(), rows: ['rates'] },
  coupons: { label: 'Coupons & Offers', permission: 'coupon.view', load: () => staffApi.coupons(), rows: ['coupons'] },
  guests: { label: 'Guests / CRM', permission: 'guest.view', load: () => staffApi.guests(), rows: ['guests'] },
  payments: { label: 'Payments & Billing', permission: 'payment.view', load: () => staffApi.payments(), rows: ['payments'] },
  folios: { label: 'Guest Folios', permission: 'folio.view', load: () => staffApi.folios(), rows: ['folios'] },
  restaurant: { label: 'Restaurant & Dining', permission: 'service.view', load: () => staffApi.serviceOrders(), rows: ['orders', 'serviceOrders'] },
  services: { label: 'Services & Spa', permission: 'service.view', load: () => staffApi.services(), rows: ['services'] },
  reports: { label: 'Reports & Analytics', permission: 'reports.view', load: () => staffApi.dashboard(), rows: null },
  staff: { label: 'Staff Management', permission: 'staff.view', load: () => staffApi.staff(), rows: ['staff'] },
  notifications: { label: 'Notifications', permission: 'notification.view', load: () => staffApi.notifications(), rows: ['notifications'] },
};

const asArray = (value) => (Array.isArray(value) ? value : []);
const idOf = (item) => item?._id || item?.id;
const humanize = (value) =>
  String(value || '')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export function AdminHomeScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 680;
  const { session } = useAuth();
  const permissions = session?.activeMembership?.permissions || [];
  const allowed = useMemo(() => new Set(permissions.map((item) => item.toLowerCase())), [permissions]);
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!allowed.has('reports.view')) return;
    setBusy(true);
    setError('');
    try {
      setDashboard(await staffApi.dashboard());
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [allowed]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, session?.activeMembership?.membershipId, session?.activeBranch?._id]);

  const kpis = dashboard
    ? [
        ['Total Guests', dashboard.totalGuests ?? 0],
        ['Gross Collected', `₹${Number(dashboard.revenue?.grossCollected || 0).toLocaleString('en-IN')}`],
        ['Open Folios', dashboard.outstandingDues?.openFolios || 0],
        ['Total Rooms', (dashboard.roomsByStatus || []).reduce((sum, item) => sum + Number(item.count || 0), 0)],
      ]
    : [];

  return (
    <AdminShell
      navigation={navigation}
      activeKey="dashboard"
      title={`Good day, ${session?.user?.name?.split(' ')[0] || 'Team'}`}
      subtitle={`${session?.activeMembership?.tenant?.name || 'Hotel'} · ${session?.activeBranch?.name || session?.activeMembership?.role?.name || 'Operations'}`}
    >
      <View style={styles.heroBanner}>
        <View style={styles.heroBannerBody}>
          <Text style={styles.heroEyebrow}>OPERATIONS CONSOLE</Text>
          <Text style={styles.heroTitle}>{session?.activeBranch?.name || session?.activeMembership?.tenant?.name || 'Hotel Overview'}</Text>
          <Text style={styles.heroSub}>
            Use the sidebar to switch between Operations, Property & Rates, Guests & Billing, and Website Management.
          </Text>
        </View>
        <Button title={busy ? 'Refreshing…' : 'Refresh'} secondary compact onPress={loadDashboard} busy={busy} />
      </View>

      {allowed.has('reports.view') ? (
        <View style={styles.section}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          {!dashboard && !busy && !error && <Notice>Dashboard metrics are currently empty.</Notice>}
          <View style={styles.kpiGrid}>
            {kpis.map(([label, value]) => (
              <Card key={label} style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
                <Text style={styles.kpiValue}>{value}</Text>
                <Text style={styles.kpiLabel}>{label}</Text>
              </Card>
            ))}
          </View>

          <View style={[styles.summaryGrid, isWide && styles.summaryGridWide]}>
            {!!dashboard?.bookingsByStatus?.length && (
              <Card style={styles.summaryCard}>
                <Text style={styles.cardHeading}>Bookings by status</Text>
                {dashboard.bookingsByStatus.map((row) => (
                  <View key={row._id} style={styles.metricRow}>
                    <Text style={styles.bodyText}>{humanize(row._id)}</Text>
                    <Text style={styles.metricValue}>{row.count}</Text>
                  </View>
                ))}
              </Card>
            )}
            {!!dashboard?.housekeepingByStatus?.length && (
              <Card style={styles.summaryCard}>
                <Text style={styles.cardHeading}>Housekeeping queue</Text>
                {dashboard.housekeepingByStatus.map((row) => (
                  <View key={row._id} style={styles.metricRow}>
                    <Text style={styles.bodyText}>{humanize(row._id)}</Text>
                    <Text style={styles.metricValue}>{row.count}</Text>
                  </View>
                ))}
              </Card>
            )}
          </View>
        </View>
      ) : (
        <Notice>Use the sidebar navigation to open your assigned hotel operations modules.</Notice>
      )}
    </AdminShell>
  );
}

export function AdminModuleScreen({ navigation, route }) {
  const moduleId = route.params?.moduleId || 'bookings';
  const module = MODULE_DEFINITIONS[moduleId];
  const { session } = useAuth();
  const allowed = useMemo(
    () => new Set((session?.activeMembership?.permissions || []).map((item) => item.toLowerCase())),
    [session?.activeMembership?.permissions]
  );

  const [rows, setRows] = useState([]);
  const [reportData, setReportData] = useState(null);
  const [mode, setMode] = useState('arrivals');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({
    id: null,
    name: '',
    basePrice: '3000',
    maxOccupancy: '2',
    bedConfiguration: '1 King Bed',
    totalRooms: '1',
    description: '',
  });

  const load = useCallback(async () => {
    if (!module || !allowed.has(module.permission)) return;
    setBusy(true);
    setError('');
    try {
      let result;
      if (moduleId === 'frontdesk') {
        result = mode === 'departures' ? await staffApi.departures() : await staffApi.arrivals();
      } else {
        result = await module.load();
      }
      if (moduleId === 'reports') {
        setReportData(result);
        setRows([]);
      } else {
        setReportData(null);
        const items = Array.isArray(result) ? result : (module.rows || []).flatMap((key) => asArray(result?.[key]));
        setRows(items);
      }
    } catch (e) {
      setRows([]);
      setReportData(null);
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [allowed, mode, module, moduleId]);

  useEffect(() => {
    load();
  }, [load, session?.activeMembership?.membershipId, session?.activeBranch?._id]);

  if (!module || !allowed.has(module.permission)) {
    return (
      <AdminShell navigation={navigation} activeKey={moduleId} title={module?.label || 'Module'} subtitle="Access control">
        <Notice tone="error">This module is not assigned to your active role.</Notice>
      </AdminShell>
    );
  }

  async function updateTask(item) {
    const id = idOf(item);
    const nextStatus = item.status === 'IN_PROGRESS' ? 'COMPLETED' : 'IN_PROGRESS';
    setBusy(true);
    setError('');
    try {
      if (moduleId === 'housekeeping') await staffApi.updateHousekeepingStatus(id, nextStatus);
      else await staffApi.updateMaintenanceStatus(id, nextStatus);
      await load();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function runFrontdeskAction(item, action) {
    const label = action === 'checkin' ? 'Check in' : 'Check out';
    Alert.alert(`${label} guest?`, `Confirm this ${label.toLowerCase()} through the front desk workflow.`, [
      { text: 'Not now', style: 'cancel' },
      {
        text: label,
        onPress: async () => {
          setBusy(true);
          setError('');
          try {
            if (action === 'checkin') await staffApi.checkIn(idOf(item));
            else await staffApi.checkOut(idOf(item));
            await load();
          } catch (e) {
            setError(getErrorMessage(e));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  const canManageHousekeeping = allowed.has('housekeeping.manage');
  const canManageMaintenance = allowed.has('maintenance.manage');
  const canCheckIn = allowed.has('frontdesk.checkin');
  const canCheckOut = allowed.has('frontdesk.checkout');
  const canCreateRoom = allowed.has('room.create');
  const canUpdateRoom = allowed.has('room.update');

  const openCategoryEditor = (cat = null) => {
    setError('');
    if (cat) {
      setCatForm({
        id: idOf(cat),
        name: cat.name || '',
        basePrice: String(cat.basePrice ?? 3000),
        maxOccupancy: String(cat.maxOccupancy ?? 2),
        bedConfiguration: cat.bedConfiguration || '1 King Bed',
        totalRooms: String(cat.totalRooms ?? 0),
        description: cat.description || '',
      });
    } else {
      setCatForm({
        id: null,
        name: '',
        basePrice: '3000',
        maxOccupancy: '2',
        bedConfiguration: '1 King Bed',
        totalRooms: '1',
        description: '',
      });
    }
    setCatModalOpen(true);
  };

  const adjustCategoryRoomCount = async (cat, nextCount) => {
    if (nextCount < 0) return;
    setBusy(true);
    setError('');
    try {
      await staffApi.updateRoomCategory(idOf(cat), { totalRooms: nextCount });
      await load();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const saveCategoryForm = async () => {
    if (!catForm.name.trim()) {
      setError('Category name is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: catForm.name.trim(),
        basePrice: Number(catForm.basePrice || 0),
        maxOccupancy: Math.max(1, Number(catForm.maxOccupancy || 2)),
        bedConfiguration: catForm.bedConfiguration.trim() || '1 King Bed',
        totalRooms: Math.max(0, Number.parseInt(catForm.totalRooms || '0', 10) || 0),
        description: catForm.description.trim(),
      };
      if (catForm.id) {
        await staffApi.updateRoomCategory(catForm.id, payload);
      } else {
        await staffApi.createRoomCategory(payload);
      }
      setCatModalOpen(false);
      await load();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell navigation={navigation} activeKey={moduleId} title={module.label}>
      <View style={styles.toolbarRow}>
        {moduleId === 'frontdesk' ? (
          <View style={styles.moduleTabs}>
            <Pressable onPress={() => setMode('arrivals')} style={[styles.moduleTab, mode === 'arrivals' && styles.moduleTabActive]}>
              <Text style={[styles.moduleTabText, mode === 'arrivals' && styles.moduleTabTextActive]}>Arrivals</Text>
            </Pressable>
            <Pressable onPress={() => setMode('departures')} style={[styles.moduleTab, mode === 'departures' && styles.moduleTabActive]}>
              <Text style={[styles.moduleTabText, mode === 'departures' && styles.moduleTabTextActive]}>Departures</Text>
            </Pressable>
          </View>
        ) : moduleId === 'room-categories' && canCreateRoom ? (
          <Button title="+ Add Category" compact onPress={() => openCategoryEditor(null)} />
        ) : <View />}
        <Button title={busy ? 'Refreshing…' : 'Refresh'} secondary compact onPress={load} busy={busy} />
      </View>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {busy && <Notice>Loading {module.label.toLowerCase()}…</Notice>}

      {moduleId === 'reports' && reportData && (
        <Card>
          <Text style={styles.cardHeading}>Financial & Occupancy Summary</Text>
          <Text style={styles.bodyText}>Total Guests: {reportData.totalGuests ?? 0}</Text>
          <Text style={styles.bodyText}>Gross Collected: ₹{Number(reportData.revenue?.grossCollected || 0).toLocaleString('en-IN')}</Text>
          <Text style={styles.bodyText}>Open Folios: {reportData.outstandingDues?.openFolios || 0}</Text>
          <Text style={styles.bodyText}>
            Outstanding Balance: ₹{Number(reportData.outstandingDues?.totalDue || 0).toLocaleString('en-IN')}
          </Text>
        </Card>
      )}

      {moduleId !== 'reports' && !rows.length && !busy && !error && (
        <Notice>No records are available in {module.label}.</Notice>
      )}

      {rows.map((item, index) => {
        const heading =
          item.bookingReference
          || item.guestId?.name
          || item.guest?.name
          || item.guestName
          || item.hotelName
          || item.userId?.name
          || item.code
          || item.title
          || item.name
          || (item.roomNumber ? `Room ${item.roomNumber}` : null)
          || item.folioNumber
          || 'Record';
        const roomName = item.room?.roomNumber || item.roomNumber || item.number || '';
        const dateText = item.checkIn ? `${new Date(item.checkIn).toLocaleDateString()} – ${new Date(item.checkOut).toLocaleDateString()}` : '';
        const priceVal = item.totalAmount ?? item.amount ?? item.basePrice ?? item.price ?? item.balanceDue;
        const status = item.status || item.bookingStatus || item.paymentStatus || (item.isPublished ? 'Published' : 'ACTIVE');
        const manageable = moduleId === 'housekeeping' ? canManageHousekeeping : moduleId === 'maintenance' ? canManageMaintenance : false;

        return (
          <Card key={idOf(item) || index}>
            <View style={styles.recordHeader}>
              <Text style={styles.cardHeading}>
                {heading}{roomName && !String(heading).includes(roomName) ? ` · Room ${roomName}` : ''}
              </Text>
              <Text style={styles.recordStatus}>{humanize(status)}</Text>
            </View>
            {!!item.roleId?.name && <Text style={styles.bodyText}>Role: {item.roleId.name}</Text>}
            {!!item.userId?.email && <Text style={styles.bodyText}>{item.userId.email}</Text>}
            {!!item.email && <Text style={styles.bodyText}>{item.email}{item.phone ? ` · ${item.phone}` : ''}</Text>}
            {!!item.city && <Text style={styles.bodyText}>{[item.address, item.city, item.state].filter(Boolean).join(', ')}</Text>}
            {!!item.issue && <Text style={styles.bodyText}>{item.issue}</Text>}
            {!!item.message && <Text style={styles.bodyText}>{item.message}</Text>}
            {!!item.description && <Text style={styles.bodyText}>{item.description}</Text>}
            {!!dateText && <Text style={styles.bodyText}>{dateText}</Text>}
            {moduleId === 'room-categories' && (
              <View style={styles.roomCountBar}>
                <Text style={styles.roomCountBadge}>
                  {Number(item.totalRooms ?? 0)} {Number(item.totalRooms ?? 0) === 1 ? 'Room Present' : 'Rooms Present'}
                </Text>
                <Text style={styles.bodyText}>
                  {item.bedConfiguration || 'King Bed'} · Max {item.maxOccupancy || 2} Guests
                </Text>
              </View>
            )}
            {priceVal !== undefined && priceVal !== null && (
              <Text style={styles.amountText}>₹{Number(priceVal || 0).toLocaleString('en-IN')}</Text>
            )}
            {moduleId === 'room-categories' && canUpdateRoom && (
              <View style={styles.categoryControls}>
                <View style={styles.stepperRow}>
                  <Text style={styles.stepperLabel}>Rooms:</Text>
                  <Pressable
                    disabled={busy || Number(item.totalRooms ?? 0) <= 0}
                    onPress={() => adjustCategoryRoomCount(item, Math.max(0, Number(item.totalRooms ?? 0) - 1))}
                    style={[styles.stepBtn, (busy || Number(item.totalRooms ?? 0) <= 0) && styles.stepBtnDisabled]}
                  >
                    <Text style={styles.stepBtnText}>−</Text>
                  </Pressable>
                  <Text style={styles.stepCount}>{Number(item.totalRooms ?? 0)}</Text>
                  <Pressable
                    disabled={busy}
                    onPress={() => adjustCategoryRoomCount(item, Number(item.totalRooms ?? 0) + 1)}
                    style={[styles.stepBtn, busy && styles.stepBtnDisabled]}
                  >
                    <Text style={styles.stepBtnText}>+</Text>
                  </Pressable>
                </View>
                <Button title="Edit Category" secondary compact onPress={() => openCategoryEditor(item)} />
              </View>
            )}

            {manageable && !['COMPLETED', 'CANCELLED'].includes(String(status).toUpperCase()) && (
              <Button
                title={status === 'IN_PROGRESS' ? 'Mark completed' : 'Start task'}
                compact
                onPress={() => updateTask(item)}
                busy={busy}
              />
            )}
            {moduleId === 'frontdesk' && mode === 'arrivals' && canCheckIn && (
              <Button title="Check in" compact onPress={() => runFrontdeskAction(item, 'checkin')} busy={busy} />
            )}
            {moduleId === 'frontdesk' && mode === 'departures' && canCheckOut && (
              <Button title="Check out" compact onPress={() => runFrontdeskAction(item, 'checkout')} busy={busy} />
            )}
            {moduleId === 'notifications' && !item.isRead && (
              <Button
                title="Mark as read"
                secondary
                compact
                onPress={async () => {
                  await staffApi.markNotificationRead(idOf(item));
                  await load();
                }}
              />
            )}
          </Card>
        );
      })}

      <Modal visible={catModalOpen} transparent animationType="slide" onRequestClose={() => setCatModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{catForm.id ? 'Edit Room Category' : 'Add Room Category'}</Text>
              <Pressable onPress={() => setCatModalOpen(false)}>
                <Text style={styles.modalClose}>Close</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              {error ? <Notice tone="error">{error}</Notice> : null}
              <Field label="Category Name" value={catForm.name} onChangeText={(name) => setCatForm({ ...catForm, name })} />
              <Field label="Base Price (INR)" value={catForm.basePrice} onChangeText={(basePrice) => setCatForm({ ...catForm, basePrice })} keyboardType="numeric" />
              <Field label="Max Occupancy" value={catForm.maxOccupancy} onChangeText={(maxOccupancy) => setCatForm({ ...catForm, maxOccupancy })} keyboardType="numeric" />
              <Field label="Bed Configuration" value={catForm.bedConfiguration} onChangeText={(bedConfiguration) => setCatForm({ ...catForm, bedConfiguration })} />
              <Field label="Number of Rooms in This Category" value={catForm.totalRooms} onChangeText={(totalRooms) => setCatForm({ ...catForm, totalRooms: totalRooms.replace(/\D/g, '') })} keyboardType="numeric" />
              <Field label="Description" value={catForm.description} onChangeText={(description) => setCatForm({ ...catForm, description })} multiline />
              <Button title={catForm.id ? 'Update Category & Rooms' : 'Create Category'} onPress={saveCategoryForm} busy={busy} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </AdminShell>
  );
}

export function AdminProfileScreen({ navigation }) {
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
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await hotelApi.updateProfile({ ...form, phone: sanitizeMobileNumber(form.phone) || null });
      setMessage('Profile updated.');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell navigation={navigation} activeKey="settings" title="Profile & Settings" subtitle="Staff account">
      <Card>
        <Text style={styles.cardHeading}>{session?.activeMembership?.tenant?.name}</Text>
        <Text style={styles.bodyText}>{session?.activeMembership?.role?.name} · {session?.activeBranch?.name || 'All assigned branches'}</Text>
        <Text style={styles.bodyText}>{session?.user?.email}</Text>
      </Card>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice>{message}</Notice> : null}
      <Field label="Name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
      <Field label="Mobile" value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} keyboardType="phone-pad" />
      <Button title="Save profile" onPress={save} busy={busy} />
      <Button title="Sign out" secondary onPress={logout} />
    </AdminShell>
  );
}

export function LoadingScreen() {
  return (
    <Page style={styles.splash}>
      <Text style={styles.splashMark}>A</Text>
      <Text style={styles.splashName}>AURELIA</Text>
      <Text style={styles.splashCaption}>HOTEL COLLECTION</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  heroBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.wine,
    borderRadius: radius.lg,
    padding: 18,
    marginBottom: 16,
  },
  heroBannerBody: { flex: 1, minWidth: 220 },
  heroEyebrow: { color: colors.brass, fontFamily: typography.sans, fontSize: 10, fontWeight: '700', letterSpacing: 1.4 },
  heroTitle: { color: colors.white, fontFamily: typography.display, fontSize: 26, fontWeight: '600', marginTop: 4 },
  heroSub: { color: '#EFE5D6', fontFamily: typography.sans, fontSize: 12, marginTop: 4, lineHeight: 18 },
  section: { gap: 12 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { flexBasis: '47%', flexGrow: 1, marginBottom: 0, borderTopColor: colors.brass, borderTopWidth: 2 },
  kpiCardWide: { flexBasis: '22%' },
  kpiValue: { color: colors.wine, fontFamily: typography.display, fontSize: 26, fontWeight: '600' },
  kpiLabel: { color: colors.muted, fontFamily: typography.sans, fontSize: 11, marginTop: 4 },
  summaryGrid: { gap: 10 },
  summaryGridWide: { flexDirection: 'row', gap: 12 },
  summaryCard: { flex: 1, marginBottom: 0 },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: colors.field },
  metricValue: { fontWeight: '700', fontSize: 13, color: colors.wine },
  toolbarRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 },
  cardHeading: { color: colors.ink, fontFamily: typography.display, fontSize: 18, fontWeight: '600', flex: 1 },
  recordHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 4 },
  bodyText: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, lineHeight: 19, marginTop: 2 },
  amountText: { color: colors.wine, fontFamily: typography.sansBold, fontSize: 13, fontWeight: '700', marginTop: 6 },
  recordStatus: { color: colors.green, fontFamily: typography.sans, fontWeight: '700', fontSize: 10, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: '#EDF6F2', borderRadius: radius.pill },
  moduleTabs: { flexDirection: 'row', gap: 8, flex: 1, maxWidth: 280 },
  moduleTab: { flex: 1, minHeight: 38, backgroundColor: colors.sand, justifyContent: 'center', alignItems: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line },
  moduleTabActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  moduleTabText: { color: colors.ink, fontFamily: typography.sans, fontWeight: '700', fontSize: 11 },
  moduleTabTextActive: { color: colors.white },
  roomCountBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 6 },
  roomCountBadge: { backgroundColor: '#FAF3E0', color: '#854D0E', borderWidth: 1, borderColor: '#EAD6A4', paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, fontSize: 11, fontWeight: '700' },
  categoryControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepperLabel: { fontSize: 12, fontWeight: '600', color: colors.ink },
  stepBtn: { width: 32, height: 32, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.field, alignItems: 'center', justifyContent: 'center' },
  stepBtnDisabled: { opacity: 0.4 },
  stepCount: { minWidth: 24, textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.wine },
  stepBtnText: { fontSize: 16, fontWeight: '700', color: colors.ink },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(22,18,15,0.5)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: colors.paper, borderRadius: radius.lg, maxHeight: '90%', width: '100%', maxWidth: 560, alignSelf: 'center', overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  modalTitle: { fontFamily: typography.heading, fontSize: 18, fontWeight: '600', color: colors.ink },
  modalClose: { color: colors.wine, fontWeight: '700', fontSize: 13 },
  modalBody: { padding: 16 },
  splash: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  splashMark: { color: colors.brass, backgroundColor: colors.wine, width: 64, height: 64, textAlign: 'center', textAlignVertical: 'center', fontSize: 38, marginBottom: 12 },
  splashName: { color: colors.wine, fontSize: 19, fontWeight: '800', letterSpacing: 4 },
  splashCaption: { color: colors.muted, fontSize: 9, letterSpacing: 2, marginTop: 6 },
});
