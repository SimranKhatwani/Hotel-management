import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, typography } from '../theme';
import { Button } from '../components/ui';

export const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
export const refObj = (value) => (value && typeof value === 'object' ? value : null);
export const refId = (value) => (value && typeof value === 'object' ? value._id : value);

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
