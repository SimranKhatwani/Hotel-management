import React from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
});