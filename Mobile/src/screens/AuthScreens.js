import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { authApi, hotelApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { isValidMobileNumber, sanitizeMobileNumber } from '../utils/inputValidation';
import { useAuth } from '../context/AuthContext';
import { colors, radius, typography } from '../theme';
import { Button, Card, Field, LinkButton, Notice, Page, Title } from '../components/ui';

export function EntryScreen({ navigation }) {
  return <Page style={styles.entry}>
    <View style={styles.brandBlock}>
      <Text style={styles.brandMark}>A</Text>
      <Text style={styles.brandName}>Aurelia Palaces</Text>
      <Text style={styles.brandCaption}>HOTEL COLLECTION</Text>
    </View>
    <View>
      <Title eyebrow="Welcome" subtitle="Sign in to discover stays or manage your hotel operations.">A stay, well considered.</Title>
      <Button title="Continue as a customer" onPress={() => navigation.navigate('SignIn', { userType: 'customer' })} />
      <Button title="Hotel Admin / Staff" secondary onPress={() => navigation.navigate('SignIn', { userType: 'staff' })} />
    </View>
    <Text style={styles.entryFoot}>Private stays. Thoughtful service.</Text>
  </Page>;
}

export function SignInScreen({ route, navigation }) {
  const { signIn } = useAuth();
  const userType = route.params?.userType || 'customer';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    setBusy(true);
    try { await signIn(userType, email, password); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  return <Page>
    <LinkButton title="Back" onPress={() => navigation.goBack()} />
    <Title eyebrow={userType === 'customer' ? 'Guest access' : 'Team access'}>
      {userType === 'customer' ? 'Welcome back' : 'Hotel team sign in'}
    </Title>
    {error ? <Notice tone="error">{error}</Notice> : null}
    <Field
      label="Email"
      name={userType === 'customer' ? 'mobile-customer-login-email' : 'mobile-staff-login-email'}
      preventAutofill={userType === 'customer'}
      value={email}
      onChangeText={setEmail}
      placeholder="name@example.com"
      keyboardType="email-address"
      autoCapitalize="none"
    />
    <Field
      label="Password"
      name={userType === 'customer' ? 'mobile-customer-login-password' : 'mobile-staff-login-password'}
      preventAutofill={userType === 'customer'}
      value={password}
      onChangeText={setPassword}
      placeholder="Enter your password"
      secureTextEntry
      autoCapitalize="none"
    />
    <Button title="Sign in" onPress={submit} busy={busy} disabled={!email || !password} />
    <LinkButton title="Forgot password?" onPress={() => navigation.navigate('PasswordTools', { mode: 'forgot' })} />
    {userType === 'customer' && <View style={styles.inlineLink}><Text style={styles.bodyText}>New to Aurelia? </Text><LinkButton title="Create an account" onPress={() => navigation.navigate('Register')} /></View>}
  </Page>;
}

export function RegisterScreen({ navigation }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  async function submit() {
    if (!isValidMobileNumber(form.phone, true)) {
      setError('Enter a mobile number with exactly 10 digits, or leave it blank.');
      return;
    }
    setBusy(true); setMessage(''); setError('');
    try {
      let propertyId;
      try {
        const res = await hotelApi.hotels({ limit: 2 });
        if ((res?.hotels || []).length === 1) propertyId = res.hotels[0]._id;
      } catch {
        // Property linking on registration is optional when catalog lookup is unavailable.
      }
      await authApi.register({
        ...form,
        phone: sanitizeMobileNumber(form.phone) || undefined,
        ...(propertyId ? { propertyId } : {}),
      });
      setMessage('Your customer account has been created. Check your email for any verification message, then sign in.');
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  return <Page>
    <LinkButton title="Back" onPress={() => navigation.goBack()} />
    <Title eyebrow="Customer account">Create your account</Title>
    {message ? <Notice>{message}</Notice> : null}
    {error ? <Notice tone="error">{error}</Notice> : null}
    <Field label="Full name" name="mobile-customer-reg-name" preventAutofill value={form.name} onChangeText={update('name')} placeholder="Your name" />
    <Field label="Email" name="mobile-customer-reg-email" preventAutofill value={form.email} onChangeText={update('email')} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" />
    <Field label="Mobile" name="mobile-customer-reg-phone" preventAutofill value={form.phone} onChangeText={update('phone')} placeholder="Optional, exactly 10 digits" keyboardType="phone-pad" />
    <Field label="Password" name="mobile-customer-reg-password" preventAutofill value={form.password} onChangeText={update('password')} placeholder="At least 8 characters" secureTextEntry autoCapitalize="none" />
    <Button title="Create account" onPress={submit} busy={busy} disabled={!form.name || !form.email || form.password.length < 8} />
    <LinkButton title="Already registered? Sign in" onPress={() => navigation.navigate('SignIn', { userType: 'customer' })} />
  </Page>;
}

export function PasswordToolsScreen({ route, navigation }) {
  const initialMode = route.params?.mode || 'forgot';
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true); setError(''); setMessage('');
    try {
      if (mode === 'forgot') {
        await authApi.forgotPassword(email);
        setMessage('If the account exists, reset instructions have been processed. Enter the emailed token in the reset form.');
      } else if (mode === 'reset') {
        await authApi.resetPassword(token, password);
        setMessage('Password updated. You can now sign in.');
      } else {
        await authApi.verifyEmail(token);
        setMessage('Email verified. You can now sign in.');
      }
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  return <Page>
    <LinkButton title="Back to sign in" onPress={() => navigation.goBack()} />
    <Title eyebrow="Account help">{mode === 'forgot' ? 'Reset your password' : mode === 'reset' ? 'Choose a new password' : 'Verify your email'}</Title>
    {message ? <Notice>{message}</Notice> : null}
    {error ? <Notice tone="error">{error}</Notice> : null}
    {mode === 'forgot' ? <Field label="Email" value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" /> : <Field label={mode === 'reset' ? 'Reset token' : 'Verification token'} value={token} onChangeText={setToken} placeholder="Paste the token from your email" autoCapitalize="none" />}
    {mode === 'reset' && <Field label="New password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry autoCapitalize="none" />}
    <Button title={mode === 'forgot' ? 'Send reset instructions' : mode === 'reset' ? 'Update password' : 'Verify email'} onPress={submit} busy={busy} disabled={mode === 'forgot' ? !email : !token || (mode === 'reset' && password.length < 8)} />
    <View style={styles.modeLinks}>
      <LinkButton title="Forgot" onPress={() => { setMode('forgot'); setMessage(''); }} />
      <LinkButton title="Reset" onPress={() => { setMode('reset'); setMessage(''); }} />
      <LinkButton title="Verify email" onPress={() => { setMode('verify'); setMessage(''); }} />
    </View>
  </Page>;
}

export function ScopeSelectScreen() {
  const { session, selectScope, logout } = useAuth();
  const [membership, setMembership] = useState(null);
  const branches = membership?.assignedBranches || [];

  function chooseMembership(item) {
    setMembership(item);
    if (!item.assignedBranches?.length) selectScope(item, null);
    if (item.assignedBranches?.length === 1) selectScope(item, item.assignedBranches[0].branch);
  }

  return <Page>
    <Title eyebrow="Verified workspace" subtitle="Choose from the tenant memberships and branch assignments returned by your account.">
      {membership ? 'Choose a branch' : 'Choose a hotel'}
    </Title>
    {membership ? <>
      <Card><Text style={styles.cardTitle}>{membership.tenant?.name || 'Hotel workspace'}</Text><Text style={styles.bodyText}>{membership.role?.name || membership.role?.code}</Text></Card>
      {branches.map((assignment) => <Pressable key={assignment.assignmentId} onPress={() => selectScope(membership, assignment.branch)}><Card><Text style={styles.cardTitle}>{assignment.branch?.name || assignment.branch?.code}</Text><Text style={styles.bodyText}>{assignment.branch?.city || 'Assigned property'}</Text></Card></Pressable>)}
      {!branches.length && <Button title="Continue to dashboard" onPress={() => selectScope(membership, null)} />}
      <LinkButton title="Choose another hotel" onPress={() => setMembership(null)} />
    </> : (session?.memberships || []).map((item) => <Pressable key={item.membershipId} onPress={() => chooseMembership(item)}><Card><Text style={styles.cardTitle}>{item.tenant?.name || 'Hotel workspace'}</Text><Text style={styles.bodyText}>{item.role?.name || item.role?.code}</Text></Card></Pressable>)}
    <LinkButton title="Sign out" onPress={logout} />
  </Page>;
}

const styles = StyleSheet.create({
  entry: { justifyContent: 'space-between', paddingTop: 32, paddingBottom: 22 },
  brandBlock: { alignItems: 'center', marginVertical: 28 },
  brandMark: { color: colors.brass, backgroundColor: colors.wine, width: 58, height: 58, textAlign: 'center', textAlignVertical: 'center', fontFamily: typography.display, fontSize: 34, marginBottom: 12, borderRadius: radius.pill },
  brandName: { color: colors.wine, fontFamily: typography.display, fontSize: 27, fontWeight: '600' },
  brandCaption: { color: colors.brass, fontFamily: typography.sans, fontSize: 9, fontWeight: '700', letterSpacing: 2, marginTop: 2 },
  entryFoot: { color: colors.muted, fontFamily: typography.sans, fontSize: 11, textAlign: 'center', paddingTop: 20 },
  inlineLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  bodyText: { color: colors.muted, fontFamily: typography.sans, fontSize: 13, lineHeight: 20 },
  cardTitle: { color: colors.ink, fontFamily: typography.display, fontSize: 19, fontWeight: '600', marginBottom: 5 },
  modeLinks: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 12 },
});