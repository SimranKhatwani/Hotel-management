import React from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme';

export function Page({ children, scroll = true, style }) {
  const content = <View style={[styles.content, style]}>{children}</View>;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>{content}</ScrollView> : content}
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

export function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, autoCapitalize = 'sentences' }) {
  const [passwordVisible, setPasswordVisible] = React.useState(false);
  const isMobile = keyboardType === 'phone-pad';
  const displayedValue = isMobile ? String(value || '').replace(/\D/g, '').slice(-10) : value;
  return <View style={styles.fieldWrap}>
    {!!label && <Text style={styles.label}>{label}</Text>}
    <View style={styles.inputRow}>
      <TextInput value={displayedValue} onChangeText={(text) => onChangeText?.(isMobile ? text.replace(/\D/g, '').slice(-10) : text)} placeholder={placeholder} placeholderTextColor="#9C958B" secureTextEntry={secureTextEntry && !passwordVisible} keyboardType={keyboardType} maxLength={isMobile ? 10 : undefined} multiline={multiline} autoCapitalize={autoCapitalize} style={[styles.input, secureTextEntry && styles.passwordInput, multiline && styles.multiline]} />
      {secureTextEntry && <Pressable onPress={() => setPasswordVisible((visible) => !visible)} style={styles.eyeButton} accessibilityRole="button" accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}>
        <MaterialCommunityIcons name={passwordVisible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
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

export function HotelImage({ uri, style, fallback }) {
  if (!uri) return <View style={[styles.imageFallback, style]}><Text style={styles.imageFallbackText}>{fallback || 'AURELIA'}</Text></View>;
  return <Image source={{ uri }} style={style} resizeMode="cover" />;
}

export function LinkButton({ title, onPress }) {
  return <Pressable onPress={onPress} hitSlop={8}><Text style={styles.link}>{title}</Text></Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { flexGrow: 1, paddingBottom: 28 },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  titleWrap: { marginBottom: 20 },
  eyebrow: { color: colors.wine, fontSize: 11, fontWeight: '700', letterSpacing: 1.4, marginBottom: 7 },
  title: { color: colors.ink, fontSize: 27, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 7 },
  button: { minHeight: 50, backgroundColor: colors.wine, borderRadius: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 8 },
  buttonSecondary: { backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line },
  buttonCompact: { minHeight: 40, paddingHorizontal: 12 },
  buttonText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  buttonTextSecondary: { color: colors.wine },
  disabled: { opacity: 0.55 },
  fieldWrap: { marginBottom: 12 },
  label: { color: colors.ink, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: { minHeight: 48, borderColor: colors.line, borderWidth: 1, borderRadius: 6, backgroundColor: colors.white, paddingHorizontal: 13, color: colors.ink, fontSize: 15 },
  inputRow: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 48 },
  eyeButton: { position: 'absolute', right: 12, height: 44, width: 30, alignItems: 'center', justifyContent: 'center' },
  multiline: { minHeight: 84, paddingTop: 12, textAlignVertical: 'top' },
  card: { backgroundColor: colors.white, borderRadius: 6, borderWidth: 1, borderColor: colors.line, padding: 15, marginBottom: 12 },
  notice: { backgroundColor: '#F1ECE2', borderRadius: 6, padding: 12, marginVertical: 8 },
  noticeError: { backgroundColor: '#F6E7E4' },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  imageFallback: { backgroundColor: colors.wine, alignItems: 'center', justifyContent: 'center' },
  imageFallbackText: { color: colors.brass, fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  link: { color: colors.wine, fontSize: 14, fontWeight: '700', paddingVertical: 8 },
});