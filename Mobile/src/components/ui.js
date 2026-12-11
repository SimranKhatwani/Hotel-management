import React from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { colors, radius, space, typography } from '../theme';
import { getPropertyImage, hotelImages, normalizeHotelImage } from '../assets/hotelImages';

export function Page({ children, scroll = true, style, scrollRef }) {
  const content = <View style={[scroll ? styles.contentScroll : styles.content, style]}>{children}</View>;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {scroll ? <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>{content}</ScrollView> : content}
    </SafeAreaView>
  );
}

export function Title({ children, eyebrow, subtitle }) {
  return <View style={styles.titleWrap}>
    {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>}
    <Text style={styles.title}>{children}</Text>
    {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
  </View>;
}

export function Button({ title, onPress, secondary = false, disabled = false, busy = false, compact = false }) {
  return <Pressable onPress={onPress} disabled={disabled || busy} style={[styles.button, secondary && styles.buttonSecondary, compact && styles.buttonCompact, (disabled || busy) && styles.disabled]}>
    {busy ? <ActivityIndicator color={secondary ? colors.wine : colors.white} /> : <Text style={[styles.buttonText, secondary && styles.buttonTextSecondary]}>{title}</Text>}
  </Pressable>;
}

export function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, autoCapitalize = 'sentences', autoComplete, textContentType, name, preventAutofill = false }) {
  const [passwordVisible, setPasswordVisible] = React.useState(false);
  const [autofillUnlocked, setAutofillUnlocked] = React.useState(!preventAutofill);
  const isMobile = keyboardType === 'phone-pad';
  const displayedValue = isMobile ? String(value || '').replace(/\D/g, '').slice(-10) : value;
  const unlock = () => {
    if (!autofillUnlocked) setAutofillUnlocked(true);
  };
  const webPreventProps = Platform.OS === 'web' && preventAutofill
    ? { readOnly: !autofillUnlocked, onFocus: unlock, onPointerDown: unlock }
    : {};
  return <View style={styles.fieldWrap}>
    {!!label && <Text style={styles.label}>{label}</Text>}
    <View style={styles.inputRow}>
      <TextInput
        value={displayedValue}
        onChangeText={(text) => onChangeText?.(isMobile ? text.replace(/\D/g, '').slice(-10) : text)}
        placeholder={placeholder}
        placeholderTextColor="#9C958B"
        secureTextEntry={secureTextEntry && !passwordVisible}
        keyboardType={keyboardType}
        maxLength={isMobile ? 10 : undefined}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        autoComplete={preventAutofill ? (secureTextEntry ? 'new-password' : 'off') : autoComplete}
        textContentType={preventAutofill ? 'none' : textContentType}
        nativeID={name}
        {...webPreventProps}
        style={[styles.input, secureTextEntry && styles.passwordInput, multiline && styles.multiline]}
      />
      {secureTextEntry && <Pressable onPress={() => setPasswordVisible((visible) => !visible)} style={styles.eyeButton} accessibilityRole="button" accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}>
        <View style={styles.eyeIcon}>
          <View style={styles.eyePupil} />
          {passwordVisible && <View style={styles.eyeSlash} />}
        </View>
      </Pressable>}
    </View>
  </View>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Notice({ children, tone = 'normal' }) {
  return <View style={[styles.notice, tone === 'error' && styles.noticeError]}><Text style={styles.noticeText}>{children}</Text></View>;
}

export function HotelImage({ uri, property, index = 0, style, fallback, imageStyle }) {
  const [failed, setFailed] = React.useState(false);
  const candidate = normalizeHotelImage(uri) || (property ? getPropertyImage(property, index) : hotelImages.jaipur);
  const fallbackSource = property ? getPropertyImage({ ...property, images: [], heroImage: null, image: null }, index) : hotelImages.jaipur;
  const [source, setSource] = React.useState(candidate);
  React.useEffect(() => {
    setFailed(false);
    setSource(candidate);
  }, [candidate]);

  return <View style={[styles.imageFrame, style]}>
    <View style={styles.imageLoading}>
      <Text style={styles.imageFallbackText}>{fallback || 'AURELIA PALACES'}</Text>
    </View>
    {!failed && <Image
      source={typeof source === 'string' ? { uri: source } : source}
      style={[StyleSheet.absoluteFill, imageStyle]}
      resizeMode="cover"
      onError={() => {
        if (source !== fallbackSource) setSource(fallbackSource);
        else setFailed(true);
      }}
    />}
  </View>;
}

export function LinkButton({ title, onPress }) {
  return <Pressable onPress={onPress} hitSlop={8}><Text style={styles.link}>{title}</Text></Pressable>;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parseIsoParts(iso) {
  const match = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
  }
  return {
    year: Number(match[1]),
    month: Math.max(0, Math.min(11, Number(match[2]) - 1)),
    day: Number(match[3]),
  };
}

function toIsoYmd(year, month, day) {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatDisplayDate(iso) {
  const match = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso || 'Select date';
  return `${match[2]}/${match[3]}/${match[1]}`;
}

export function DateField({ label, value, onChange, minDate }) {
  const [open, setOpen] = React.useState(false);
  const initial = parseIsoParts(value || minDate);
  const [viewYear, setViewYear] = React.useState(initial.year);
  const [viewMonth, setViewMonth] = React.useState(initial.month);

  React.useEffect(() => {
    if (open) {
      const target = parseIsoParts(value || minDate);
      setViewYear(target.year);
      setViewMonth(target.month);
    }
  }, [open, value, minDate]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayDate = new Date();
  const todayIso = toIsoYmd(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const stepMonth = (delta) => {
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setViewMonth(nextMonth);
    setViewYear(nextYear);
  };

  return (
    <View style={styles.fieldWrap}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <Pressable
        onPress={() => setOpen(true)}
        style={styles.dateTrigger}
        accessibilityRole="button"
        accessibilityLabel={label ? `${label} ${formatDisplayDate(value)}` : 'Select date'}
      >
        <View style={styles.dateLeft}>
          <Calendar size={16} color={colors.brass} />
          <Text style={styles.dateValueText} numberOfLines={1}>
            {formatDisplayDate(value)}
          </Text>
        </View>
        <Calendar size={14} color={colors.ink} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.calBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.calCard} onPress={() => {}}>
            <View style={styles.calTopRow}>
              <Text style={styles.calHeading}>{label || 'Select Date'}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                <X size={18} color={colors.muted} />
              </Pressable>
            </View>

            <View style={styles.calMonthBar}>
              <Pressable onPress={() => stepMonth(-1)} style={styles.calNavBtn} hitSlop={8}>
                <ChevronLeft size={18} color={colors.ink} />
              </Pressable>
              <Text style={styles.calMonthLabel}>{MONTHS[viewMonth]} {viewYear}</Text>
              <Pressable onPress={() => stepMonth(1)} style={styles.calNavBtn} hitSlop={8}>
                <ChevronRight size={18} color={colors.ink} />
              </Pressable>
            </View>

            <View style={styles.calWeekRow}>
              {WEEKDAYS.map((wd) => (
                <Text key={wd} style={styles.calWeekday}>{wd}</Text>
              ))}
            </View>

            <View style={styles.calGrid}>
              {cells.map((dayNum, idx) => {
                if (!dayNum) {
                  return <View key={`empty-${idx}`} style={styles.calDayCell} />;
                }
                const iso = toIsoYmd(viewYear, viewMonth, dayNum);
                const disabled = Boolean(minDate && iso < minDate);
                const selected = iso === value;
                const isToday = iso === todayIso;
                return (
                  <Pressable
                    key={iso}
                    disabled={disabled}
                    onPress={() => {
                      onChange?.(iso);
                      setOpen(false);
                    }}
                    style={[
                      styles.calDayCell,
                      isToday && !selected && styles.calDayToday,
                      selected && styles.calDaySelected,
                      disabled && styles.calDayDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.calDayText,
                        selected && styles.calDayTextSelected,
                        disabled && styles.calDayTextDisabled,
                      ]}
                    >
                      {dayNum}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.calFooter}>
              <Pressable
                onPress={() => {
                  const fallbackIso = minDate && minDate > todayIso ? minDate : todayIso;
                  onChange?.(fallbackIso);
                  setOpen(false);
                }}
                style={styles.calActionBtn}
              >
                <Text style={styles.calActionText}>Earliest Available</Text>
              </Pressable>
              <Pressable onPress={() => setOpen(false)} style={styles.calCloseBtn}>
                <Text style={styles.calCloseText}>Close</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, width: '100%', backgroundColor: colors.paper },
  scroll: { flexGrow: 1, paddingBottom: 24, alignItems: 'center' },
  contentScroll: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.md, paddingTop: space.md },
  content: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.md, paddingTop: space.md },
  titleWrap: { marginBottom: space.md },
  eyebrow: { color: colors.wine, fontFamily: typography.sans, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 7 },
  title: { color: colors.ink, fontFamily: typography.heading, fontSize: 29, fontWeight: '500', lineHeight: 35 },
  subtitle: { color: colors.muted, fontFamily: typography.sans, fontSize: 13, lineHeight: 19, marginTop: 6 },
  button: { minHeight: 48, backgroundColor: colors.wine, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 8 },
  buttonSecondary: { backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line },
  buttonCompact: { minHeight: 40, paddingHorizontal: 12 },
  buttonText: { color: colors.white, fontFamily: typography.sansBold, fontSize: 13, fontWeight: '700' },
  buttonTextSecondary: { color: colors.wine },
  disabled: { opacity: 0.55 },
  fieldWrap: { marginBottom: 10 },
  label: { color: colors.ink, fontFamily: typography.sansStrong, fontSize: 11, fontWeight: '600', marginBottom: 5 },
  input: { minHeight: 46, borderColor: colors.line, borderWidth: 1, borderRadius: radius.sm, backgroundColor: colors.field, paddingHorizontal: 12, color: colors.ink, fontFamily: typography.sans, fontSize: 13 },
  inputRow: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 48 },
  eyeButton: { position: 'absolute', right: 12, height: 44, width: 30, alignItems: 'center', justifyContent: 'center' },
  eyeIcon: { width: 19, height: 13, borderWidth: 1.5, borderColor: colors.muted, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  eyePupil: { width: 5, height: 5, backgroundColor: colors.muted, borderRadius: 3 },
  eyeSlash: { position: 'absolute', width: 24, height: 1.5, backgroundColor: colors.muted, transform: [{ rotate: '-35deg' }] },
  multiline: { minHeight: 84, paddingTop: 12, textAlignVertical: 'top' },
  card: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 12 },
  notice: { backgroundColor: colors.sand, borderRadius: radius.sm, padding: 12, marginVertical: 8 },
  noticeError: { backgroundColor: '#F6E7E4' },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  imageFrame: { overflow: 'hidden', backgroundColor: colors.field, position: 'relative' },
  imageLoading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.field },
  imageFallbackText: { color: colors.wine, fontFamily: typography.display, fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  link: { color: colors.wine, fontFamily: typography.sans, fontSize: 13, fontWeight: '700', paddingVertical: 8 },
  dateTrigger: {
    minHeight: 46,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  dateValueText: { color: colors.ink, fontFamily: typography.sans, fontSize: 13, fontWeight: '500' },
  calBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(25, 16, 14, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  calCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  calTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  calHeading: { color: colors.wine, fontFamily: typography.display, fontSize: 20, fontWeight: '600' },
  calMonthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  calNavBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthLabel: { color: colors.ink, fontFamily: typography.sansStrong, fontSize: 14, fontWeight: '700' },
  calWeekRow: { flexDirection: 'row', marginBottom: 6 },
  calWeekday: {
    flex: 1,
    textAlign: 'center',
    color: colors.muted,
    fontFamily: typography.sansStrong,
    fontSize: 11,
    fontWeight: '700',
  },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  calDayToday: { borderWidth: 1, borderColor: colors.brass },
  calDaySelected: { backgroundColor: colors.wine },
  calDayDisabled: { opacity: 0.35 },
  calDayText: { color: colors.ink, fontFamily: typography.sans, fontSize: 13, fontWeight: '500' },
  calDayTextSelected: { color: colors.white, fontWeight: '700' },
  calDayTextDisabled: { color: colors.muted },
  calFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  calActionBtn: { paddingVertical: 6, paddingHorizontal: 10 },
  calActionText: { color: colors.wine, fontFamily: typography.sansStrong, fontSize: 12, fontWeight: '700' },
  calCloseBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  calCloseText: { color: colors.ink, fontFamily: typography.sansStrong, fontSize: 12, fontWeight: '600' },
});