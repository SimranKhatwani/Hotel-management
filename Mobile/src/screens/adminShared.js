import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, typography } from '../theme';
import { Button } from '../components/ui';

export const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
export const refObj = (value) => (value && typeof value === 'object' ? value : null);
export const refId = (value) => (value && typeof value === 'object' ? value._id : value);

export function normalizeDashboardOverview(raw = {}, arrivalsRes = null, departuresRes = null) {
  const source = raw || {};
  const legacyKpis = source.kpis || {};

  const bookingStatusMap = Array.isArray(source.bookingsByStatus)
    ? source.bookingsByStatus.reduce((acc, row) => {
        const key = String(row?._id || 'UNKNOWN').toUpperCase();
        acc[key] = (acc[key] || 0) + Number(row?.count || 0);
        return acc;
      }, {})
    : (source.bookingsByStatus && typeof source.bookingsByStatus === 'object' ? source.bookingsByStatus : {});

  const totalBookings = legacyKpis.totalBookings
    ?? Object.values(bookingStatusMap).reduce((sum, count) => sum + Number(count || 0), 0);

  const totalRooms = legacyKpis.totalRooms
    ?? (Array.isArray(source.roomsByStatus)
      ? source.roomsByStatus.reduce((sum, row) => sum + Number(row?.count || 0), 0)
      : 0);

  const pendingHousekeepingTasks = legacyKpis.pendingHousekeepingTasks
    ?? (Array.isArray(source.housekeepingByStatus)
      ? source.housekeepingByStatus.reduce((sum, row) => {
          const st = String(row?._id || '').toUpperCase();
          return ['COMPLETED', 'VERIFIED', 'CANCELLED'].includes(st) ? sum : sum + Number(row?.count || 0);
        }, 0)
      : 0);

  const todayArrivals = arrivalsRes?.pagination?.total
    ?? (Array.isArray(arrivalsRes?.arrivals) ? arrivalsRes.arrivals.length : undefined)
    ?? legacyKpis.todayArrivals
    ?? 0;

  const todayDepartures = departuresRes?.pagination?.total
    ?? (Array.isArray(departuresRes?.departures) ? departuresRes.departures.length : undefined)
    ?? legacyKpis.todayDepartures
    ?? 0;

  return {
    kpis: {
      totalBookings,
      revenueCollected: source.revenue?.netRevenue ?? source.revenue?.grossCollected ?? legacyKpis.revenueCollected ?? 0,
      totalRooms,
      openFolios: source.outstandingDues?.openFolios ?? legacyKpis.openFolios ?? 0,
      todayArrivals,
      todayDepartures,
      pendingHousekeepingTasks,
      totalGuests: source.totalGuests ?? legacyKpis.totalGuests ?? 0,
    },
    bookingsByStatus: bookingStatusMap,
    revenue: source.revenue || {},
    roomsByStatus: Array.isArray(source.roomsByStatus) ? source.roomsByStatus : [],
    outstandingDues: source.outstandingDues || {},
  };
}

const ROOM_STATUS_DISPLAY = [
  { api: 'AVAILABLE', label: 'Available', tone: 'green' },
  { api: 'OCCUPIED', label: 'Occupied', tone: 'wine' },
  { api: 'RESERVED', label: 'Reserved', tone: 'amber' },
  { api: 'CLEANING', label: 'Cleaning', tone: 'amber' },
  { api: 'MAINTENANCE', label: 'Under Maintenance', tone: 'red' },
  { api: 'BLOCKED', label: 'Out of Service', tone: 'neutral' },
];

const PAYMENT_METHOD_LABEL = {
  CREDIT_CARD: 'Credit Card',
  DEBIT_CARD: 'Debit Card',
  UPI: 'UPI',
  NET_BANKING: 'Net Banking',
  PAY_AT_HOTEL: 'Pay at Hotel',
  CASH: 'Cash',
};

const BOOKING_STATUS_LABEL = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked-in',
  CHECKED_OUT: 'Checked-out',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

const PAYMENT_STATUS_LABEL = {
  PENDING: 'Pending',
  SUCCESS: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Refunded',
  CANCELLED: 'Cancelled',
  UNPAID: 'Pending',
  PARTIALLY_PAID: 'Partially Paid',
  PAID: 'Paid',
};

export function buildAdminDashboardState({
  rooms = [],
  bookings = [],
  payments = [],
  dateFilter = '30d',
  customStart,
  customEnd,
  todayStr = new Date().toISOString().slice(0, 10),
}) {
  const activeRooms = rooms.filter((r) => !r.isDeleted);
  const totalRooms = activeRooms.length;
  const availableRooms = activeRooms.filter((r) => String(r.status || '').toUpperCase() === 'AVAILABLE').length;
  const occupiedRooms = activeRooms.filter((r) => String(r.status || '').toUpperCase() === 'OCCUPIED').length;

  const normalizedBookings = bookings.map((b) => {
    const checkIn = toIsoDate(b.checkIn);
    const checkOut = toIsoDate(b.checkOut);
    const d1 = new Date(`${checkIn}T00:00:00Z`);
    const d2 = new Date(`${checkOut}T00:00:00Z`);
    const nights = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) || 1);

    const linkedPayments = payments.filter((p) => {
      const pid = p.bookingId && typeof p.bookingId === 'object' ? p.bookingId._id : p.bookingId;
      return String(pid || '') === String(b._id);
    });
    const successfulPaid = linkedPayments
      .filter((p) => p.paymentType !== 'REFUND' && ['SUCCESS', 'PARTIALLY_REFUNDED'].includes(String(p.status || '').toUpperCase()))
      .reduce((sum, p) => sum + Number(p.amount || 0) - Number(p.refundedAmount || 0), 0);

    const folioSummary = b.folioSummary || null;
    const totalAmount = Number(folioSummary?.totalCharges ?? b.totalAmount ?? 0);
    const extrasTotal = Number(folioSummary?.extrasTotal || 0);
    const paidAmount =
      folioSummary?.totalPaid !== undefined && folioSummary?.totalPaid !== null
        ? Number(folioSummary.totalPaid)
        : successfulPaid > 0
        ? successfulPaid
        : String(b.paymentStatus || '').toUpperCase() === 'PAID'
        ? totalAmount
        : 0;
    const balanceDue =
      folioSummary?.balanceDue !== undefined && folioSummary?.balanceDue !== null
        ? Number(folioSummary.balanceDue)
        : Math.max(0, totalAmount - paidAmount);

    const assignedRooms = Array.isArray(b.assignedRooms) ? b.assignedRooms : [];
    const roomNumbers = Array.isArray(b.roomNumbers) && b.roomNumbers.length
      ? b.roomNumbers
      : assignedRooms.map((ar) => ar.roomId?.roomNumber).filter(Boolean);
    const categoryName = assignedRooms[0]?.categoryId?.name || b.categoryId?.name || 'Suite';
    const rawStatus = String(b.bookingStatus || '').toUpperCase();
    let rawPaymentStatus = String(b.paymentStatus || '').toUpperCase();
    if (rawPaymentStatus !== 'REFUNDED') {
      if (balanceDue <= 0.01 && paidAmount > 0) rawPaymentStatus = 'PAID';
      else if (paidAmount > 0 && balanceDue > 0.01) rawPaymentStatus = 'PARTIALLY_PAID';
    }

    return {
      id: b._id,
      ticket: shortTicket(b.bookingNumber, b._id),
      bookingNumber: b.bookingNumber || shortTicket(b.bookingNumber, b._id),
      guestName: b.guestId?.name || 'Guest',
      categoryName,
      roomNumbers: roomNumbers.length ? roomNumbers : ['Pending'],
      checkIn,
      checkOut,
      nights,
      rawStatus,
      statusLabel: BOOKING_STATUS_LABEL[rawStatus] || b.bookingStatus || 'Confirmed',
      rawPaymentStatus,
      paymentStatusLabel: PAYMENT_STATUS_LABEL[rawPaymentStatus] || 'Pending',
      totalAmount,
      extrasTotal,
      paidAmount,
      balanceDue,
      createdAt: b.createdAt || b.checkIn,
    };
  });

  let rangeStart = addDays(todayStr, -30);
  let rangeEnd = addDays(todayStr, 30);
  if (dateFilter === 'today') {
    rangeStart = todayStr;
    rangeEnd = todayStr;
  } else if (dateFilter === '7d') {
    rangeStart = addDays(todayStr, -7);
    rangeEnd = addDays(todayStr, 7);
  } else if (dateFilter === 'month') {
    rangeStart = `${todayStr.slice(0, 7)}-01`;
    rangeEnd = addDays(todayStr, 30);
  } else if (dateFilter === 'custom') {
    rangeStart = customStart || addDays(todayStr, -30);
    rangeEnd = customEnd || todayStr;
  }

  const filteredBookings = normalizedBookings.filter(
    (b) => b.checkIn >= rangeStart && b.checkIn <= rangeEnd
  );

  const todaysCheckIns = normalizedBookings.filter(
    (b) => b.checkIn === todayStr && ['CONFIRMED', 'PENDING'].includes(b.rawStatus)
  );
  const todaysCheckOuts = normalizedBookings.filter(
    (b) => b.checkOut === todayStr && b.rawStatus === 'CHECKED_IN'
  );

  const totalRevenue = filteredBookings
    .filter((b) => b.rawStatus !== 'CANCELLED')
    .reduce((sum, b) => sum + Number(b.paidAmount || 0), 0);

  const pendingPaymentsAmount = normalizedBookings
    .filter((b) => b.rawStatus !== 'CANCELLED' && b.paidAmount < b.totalAmount)
    .reduce((sum, b) => sum + Math.max(0, b.totalAmount - b.paidAmount), 0);

  const cancelledCount = filteredBookings.filter((b) => b.rawStatus === 'CANCELLED').length;

  const trendData = [];
  for (let i = -6; i <= 3; i += 1) {
    const d = addDays(todayStr, i);
    const dayBookings = normalizedBookings.filter(
      (b) => b.checkIn <= d && b.checkOut > d && b.rawStatus !== 'CANCELLED'
    );
    const dayRev = dayBookings.reduce(
      (s, b) => s + Math.round((b.totalAmount || 0) / Math.max(1, b.nights)),
      0
    );
    const occPct = totalRooms > 0 ? Math.min(100, Math.round((dayBookings.length / totalRooms) * 100)) : 0;
    trendData.push({
      date: d.slice(5),
      revenue: dayRev,
      bookings: dayBookings.length,
      occupancy: occPct,
    });
  }

  const statusBreakdown = ROOM_STATUS_DISPLAY.map((entry) => ({
    status: entry.label,
    tone: entry.tone,
    count: activeRooms.filter((r) => String(r.status || '').toUpperCase() === entry.api).length,
  }));

  const recentBookings = [...normalizedBookings]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 5);

  const recentTransactions = [...payments]
    .sort((a, b) => new Date(b.paidAt || b.createdAt || 0) - new Date(a.paidAt || a.createdAt || 0))
    .slice(0, 5)
    .map((p) => {
      const bookingObj = refObj(p.bookingId);
      const rawStatus = String(p.status || '').toUpperCase();
      return {
        id: p._id,
        ref: shortTicket(bookingObj?.bookingNumber || p.transactionId, p._id),
        guestName: bookingObj?.guestId?.name || p.guestName || 'Guest',
        method: PAYMENT_METHOD_LABEL[p.method] || p.method || 'UPI',
        rawStatus,
        statusLabel: PAYMENT_STATUS_LABEL[rawStatus] || p.status || 'Paid',
        amount: Number(p.amount || 0),
      };
    });

  return {
    totalRooms,
    availableRooms,
    occupiedRooms,
    todaysCheckIns,
    todaysCheckOuts,
    bookingsInRangeCount: filteredBookings.length,
    totalRevenue,
    pendingPaymentsAmount,
    cancelledCount,
    trendData,
    statusBreakdown,
    recentBookings,
    recentTransactions,
  };
}

export function shortTicket(refCode, fallbackId) {
  const cleaned = String(refCode || '').trim();
  if (/^#?\d{3,4}$/.test(cleaned)) {
    return cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
  }
  const source = String(fallbackId || cleaned || '0');
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) {
    hash = (hash * 31 + source.charCodeAt(i)) % 9000;
  }
  return `#${1000 + Math.abs(hash)}`;
}

export function toIsoDate(value) {
  if (!value) return new Date().toISOString().slice(0, 10);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
}

export function addDays(isoDate, days) {
  const base = new Date(`${toIsoDate(isoDate)}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function formatShortDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function StatusChip({ label, tone = 'neutral' }) {
  const palette = {
    green: { bg: '#E8F0EB', fg: colors.green, bd: '#CBE0D2' },
    wine: { bg: '#F7ECEE', fg: colors.wine, bd: '#E5CBD0' },
    amber: { bg: '#FBF3E4', fg: '#9A6B16', bd: '#ECD9B4' },
    red: { bg: '#FDF0EE', fg: colors.red, bd: '#F0C7C1' },
    neutral: { bg: colors.field, fg: colors.muted, bd: colors.line },
  }[tone] || { bg: colors.field, fg: colors.muted, bd: colors.line };

  return (
    <View style={[adminStyles.statusChip, { backgroundColor: palette.bg, borderColor: palette.bd }]}>
      <Text style={[adminStyles.statusChipText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function SelectChips({ label, options, value, onChange, getValue = (o) => o.value ?? o, getLabel = (o) => o.label ?? String(o) }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {!!label && <Text style={adminStyles.chipFieldLabel}>{label}</Text>}
      <View style={adminStyles.chipWrap}>
        {options.map((opt) => {
          const v = getValue(opt);
          const l = getLabel(opt);
          const active = v === value;
          return (
            <Pressable
              key={String(v)}
              onPress={() => onChange(v)}
              style={[adminStyles.choiceChip, active && adminStyles.choiceChipActive]}
            >
              <Text style={[adminStyles.choiceChipText, active && adminStyles.choiceChipTextActive]}>
                {l}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function FormModal({ visible, title, subtitle, onClose, onSubmit, submitLabel = 'Save', busy = false, children }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={adminStyles.modalBackdrop}>
        <View style={adminStyles.modalCard}>
          <Text style={adminStyles.modalEyebrow}>PROPERTY CONSOLE</Text>
          <Text style={adminStyles.modalTitle}>{title}</Text>
          {!!subtitle && <Text style={adminStyles.modalSub}>{subtitle}</Text>}
          <ScrollView style={{ maxHeight: 430 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          <View style={adminStyles.modalActions}>
            <View style={{ flex: 1 }}>
              <Button title="Cancel" secondary compact onPress={onClose} disabled={busy} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title={busy ? 'Saving…' : submitLabel} compact onPress={onSubmit} busy={busy} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export const adminStyles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  filterRow: { gap: 7, paddingBottom: 10 },
  filterChip: { borderColor: colors.line, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.white },
  filterChipActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  filterChipText: { color: colors.muted, fontFamily: typography.sans, fontSize: 11, fontWeight: '700' },
  filterChipTextActive: { color: colors.white },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 10 },
  halfRow: { flexDirection: 'row', gap: 10 },
  halfCol: { flex: 1 },
  cardTitle: { color: colors.ink, fontFamily: typography.display, fontSize: 18, fontWeight: '600', flexShrink: 1 },
  cardSub: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, lineHeight: 18, marginTop: 2 },
  cardPrice: { color: colors.wine, fontFamily: typography.sans, fontSize: 14, fontWeight: '700', marginTop: 4 },
  metaText: { color: colors.ink, fontFamily: typography.sans, fontSize: 12, marginTop: 4 },
  statusChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1 },
  statusChipText: { fontSize: 10, fontWeight: '700', fontFamily: typography.sans, textTransform: 'uppercase' },
  chipFieldLabel: { color: colors.ink, fontFamily: typography.sans, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choiceChip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  choiceChipActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  choiceChipText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  choiceChipTextActive: { color: colors.white },
  actionBtn: { backgroundColor: colors.wine, borderRadius: radius.sm, paddingVertical: 7, paddingHorizontal: 12 },
  actionBtnText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  secondaryBtn: { backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingVertical: 7, paddingHorizontal: 12 },
  secondaryBtnText: { color: colors.wine, fontSize: 11, fontWeight: '700' },
  dangerBtn: { backgroundColor: '#FDF0EE', borderWidth: 1, borderColor: '#F0C7C1', borderRadius: radius.sm, paddingVertical: 7, paddingHorizontal: 12 },
  dangerBtnText: { color: colors.red, fontSize: 11, fontWeight: '700' },
  stepperBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, backgroundColor: colors.field, overflow: 'hidden' },
  stepperBtn: { paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  stepperVal: { paddingHorizontal: 10, fontSize: 12, fontWeight: '700', color: colors.ink },
  segmentRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  segmentPill: { flex: 1, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center' },
  segmentPillActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  segmentText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  segmentTextActive: { color: colors.white },
  matrixHeaderCell: { width: 64, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  matrixCell: { width: 64, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderColor: colors.line },
  matrixRoomCol: { width: 120, paddingVertical: 8, paddingHorizontal: 8, justifyContent: 'center', borderRightWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(22, 18, 15, 0.5)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 480, backgroundColor: colors.white, borderRadius: radius.md, padding: 18, borderWidth: 1, borderColor: colors.line },
  modalEyebrow: { color: colors.brass, fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  modalTitle: { color: colors.ink, fontFamily: typography.heading, fontSize: 22, fontWeight: '600', marginTop: 2, marginBottom: 4 },
  modalSub: { color: colors.muted, fontSize: 12, marginBottom: 12 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
});
