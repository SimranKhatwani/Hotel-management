import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { hotelApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { isValidMobileNumber, sanitizeMobileNumber } from '../utils/inputValidation';
import { colors } from '../theme';
import { Button, Card, Field, HotelImage, LinkButton, Notice, Page, Title } from '../components/ui';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const firstImage = (record) => {
  const image = record?.images?.[0] || record?.heroImage || record?.image;
  return typeof image === 'string' ? image : image?.url || image?.src || '';
};
const recordName = (record) => record?.hotelName || record?.name || record?.property?.name || 'Hotel';
const recordId = (record) => record?._id || record?.id || record?.propertyId;
const formatDate = (value) => value ? new Date(value).toLocaleDateString() : 'Not set';
const nextDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

function HotelCard({ hotel, onPress }) {
  return <Pressable onPress={onPress}>
    <Card style={styles.hotelCard}>
      <HotelImage uri={firstImage(hotel)} fallback={recordName(hotel)} style={styles.hotelImage} />
      <View style={styles.hotelInfo}>
        <Text style={styles.hotelName}>{recordName(hotel)}</Text>
        <Text style={styles.muted}>{[hotel.city, hotel.state, hotel.country].filter(Boolean).join(', ') || 'Published property'}</Text>
        {!!hotel.description && <Text numberOfLines={2} style={styles.description}>{hotel.description}</Text>}
        <Text style={styles.linkText}>View hotel  ›</Text>
      </View>
    </Card>
  </Pressable>;
}

export function CustomerHomeScreen({ navigation }) {
  const [hotels, setHotels] = useState([]);
  const [destination, setDestination] = useState('');
  const [dates, setDates] = useState({ checkIn: nextDate(3), checkOut: nextDate(5), adults: '2', children: '0' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(params = {}) {
    setBusy(true); setError('');
    try { const result = await hotelApi.hotels({ limit: 6, ...params }); setHotels(result.hotels || []); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []);

  return <Page>
    <View style={styles.homeTop}><Text style={styles.eyebrow}>AURELIA HOTEL COLLECTION</Text><Text style={styles.homeTitle}>Find your next stay.</Text></View>
    <Card>
      <Field label="Destination or hotel" value={destination} onChangeText={setDestination} placeholder="City, property, or landmark" />
      <View style={styles.rowFields}>
        <View style={styles.halfField}><Field label="Check-in" value={dates.checkIn} onChangeText={(value) => setDates({ ...dates, checkIn: value })} placeholder="YYYY-MM-DD" /></View>
        <View style={styles.halfField}><Field label="Check-out" value={dates.checkOut} onChangeText={(value) => setDates({ ...dates, checkOut: value })} placeholder="YYYY-MM-DD" /></View>
      </View>
      <View style={styles.rowFields}>
        <View style={styles.halfField}><Field label="Adults" value={dates.adults} onChangeText={(value) => setDates({ ...dates, adults: value })} keyboardType="number-pad" /></View>
        <View style={styles.halfField}><Field label="Children" value={dates.children} onChangeText={(value) => setDates({ ...dates, children: value })} keyboardType="number-pad" /></View>
      </View>
      <Button title="Search stays" compact onPress={() => load({ search: destination, city: destination })} />
    </Card>
    <Title eyebrow="Handpicked" subtitle="Properties published by participating hotels.">Featured stays</Title>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {!hotels.length && !busy ? <Notice>No published stays matched yet.</Notice> : null}
    {hotels.slice(0, 4).map((hotel) => <HotelCard key={recordId(hotel)} hotel={hotel} onPress={() => navigation.navigate('HotelDetail', { hotel, bookingSearch: dates })} />)}
    <Button title={busy ? 'Loading stays…' : 'Explore all hotels'} secondary onPress={() => navigation.navigate('Explore', { bookingSearch: dates })} />
  </Page>;
}

export function ExploreScreen({ navigation, route }) {
  const [query, setQuery] = useState('');
  const [hotels, setHotels] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function search() {
    setBusy(true); setError('');
    try { const result = await hotelApi.hotels({ search: query, limit: 30 }); setHotels(result.hotels || []); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => { search(); }, []);

  return <Page>
    <Title eyebrow="Explore">Stays worth the journey</Title>
    <Field label="Search hotels or destinations" value={query} onChangeText={setQuery} placeholder="Try Jaipur or a hotel name" />
    <Button title={busy ? 'Searching…' : 'Search'} onPress={search} disabled={busy} />
    {error ? <Notice tone="error">{error}</Notice> : null}
    {!hotels.length && !busy && <Notice>No published properties found.</Notice>}
    {hotels.map((hotel) => <HotelCard key={recordId(hotel)} hotel={hotel} onPress={() => navigation.navigate('HotelDetail', { hotel, bookingSearch: route.params?.bookingSearch })} />)}
  </Page>;
}

export function HotelDetailScreen({ route }) {
  const initialHotel = route.params?.hotel;
  const [hotel, setHotel] = useState(initialHotel || null);
  const [categories, setCategories] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [dates, setDates] = useState({ checkIn: route.params?.bookingSearch?.checkIn || nextDate(3), checkOut: route.params?.bookingSearch?.checkOut || nextDate(5), adults: route.params?.bookingSearch?.adults || '2', children: route.params?.bookingSearch?.children || '0' });
  const [guest, setGuest] = useState({ name: '', phone: '', email: '' });
  const [couponCode, setCouponCode] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const propertyId = recordId(hotel);
  const { session } = useAuth();

  useEffect(() => {
    let active = true;
    if (!initialHotel?.slug) return undefined;
    hotelApi.hotel(initialHotel.slug).then((result) => { if (active) setHotel(result.hotel || initialHotel); }).catch(() => {});
    return () => { active = false; };
  }, [initialHotel?.slug]);

  useEffect(() => {
    if (!propertyId) return;
    hotelApi.categories(propertyId).then((result) => setCategories(result.categories || [])).catch((e) => setError(getErrorMessage(e)));
  }, [propertyId]);

  async function checkAvailability() {
    setBusy(true); setError(''); setAvailability(null); setSelectedCategory(null); setConfirmed(null);
    try {
      const result = await hotelApi.availability(propertyId, { ...dates, adults: Number(dates.adults), numberOfRooms: 1 });
      setAvailability(result);
      setCategories(result.categories || categories);
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  async function createBooking() {
    if (!selectedCategory) return setError('Select an available room category first.');
    const guestPhone = sanitizeMobileNumber(guest.phone || session?.user?.phone);
    if (!isValidMobileNumber(guestPhone)) return setError('Enter a guest mobile number with exactly 10 digits.');
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await hotelApi.createBooking({
        propertyId,
        checkIn: dates.checkIn,
        checkOut: dates.checkOut,
        adults: Number(dates.adults),
        children: Number(dates.children),
        rooms: [{ categoryId: selectedCategory.category?._id || selectedCategory._id || selectedCategory.categoryId, quantity: 1, mealPlan: 'ROOM_ONLY' }],
        couponCode: couponCode.trim() || undefined,
        guest: { name: guest.name || session?.user?.name, email: guest.email || session?.user?.email, phone: guestPhone },
        source: 'MOBILE_APP',
      });
      setConfirmed(result);
      setMessage('Your booking was created by the hotel booking service. The displayed total is authoritative.');
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  async function payAtHotel() {
    const booking = confirmed?.booking;
    if (!booking?._id) return;
    setBusy(true); setError('');
    try {
      await hotelApi.payAtHotel(booking._id, booking.totalAmount);
      setMessage('Pay at Hotel was recorded. Payment status is available in My Bookings.');
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  const hotelServices = hotel?.services || [];
  const selectableCategories = availability?.categories || categories;
  const stayDates = `${dates.checkIn}  →  ${dates.checkOut}`;

  return <Page>
    <HotelImage uri={firstImage(hotel)} style={styles.detailImage} fallback={recordName(hotel)} />
    <Title eyebrow={hotel?.city || 'Published hotel'} subtitle={[hotel?.city, hotel?.state, hotel?.country].filter(Boolean).join(', ')}>{recordName(hotel)}</Title>
    {!!hotel?.description && <Text style={styles.description}>{hotel.description}</Text>}
    {!!hotel?.address && <Text style={styles.muted}>{hotel.address}</Text>}
    {!!hotel?.phone && <Text style={styles.muted}>Contact {hotel.phone}</Text>}
    {!!hotel?.amenities?.length && <Card><Text style={styles.sectionLabel}>AMENITIES</Text><Text style={styles.bodyText}>{hotel.amenities.join('  ·  ')}</Text></Card>}
    {!!hotel?.policies?.length && <Card><Text style={styles.sectionLabel}>PROPERTY POLICIES</Text>{hotel.policies.map((policy, index) => <Text style={styles.bodyText} key={index}>{typeof policy === 'string' ? policy : policy.name || policy.description}</Text>)}</Card>}
    <Title eyebrow="Your stay">Check dates and availability</Title>
    <View style={styles.rowFields}>
      <View style={styles.halfField}><Field label="Check-in" value={dates.checkIn} onChangeText={(value) => setDates({ ...dates, checkIn: value })} placeholder="YYYY-MM-DD" /></View>
      <View style={styles.halfField}><Field label="Check-out" value={dates.checkOut} onChangeText={(value) => setDates({ ...dates, checkOut: value })} placeholder="YYYY-MM-DD" /></View>
    </View>
    <View style={styles.rowFields}>
      <View style={styles.halfField}><Field label="Adults" value={dates.adults} onChangeText={(value) => setDates({ ...dates, adults: value })} keyboardType="number-pad" /></View>
      <View style={styles.halfField}><Field label="Children" value={dates.children} onChangeText={(value) => setDates({ ...dates, children: value })} keyboardType="number-pad" /></View>
    </View>
    <Button title={busy ? 'Checking…' : 'Check availability'} onPress={checkAvailability} busy={busy} />
    {error ? <Notice tone="error">{error}</Notice> : null}
    {!!availability && <Notice>Availability checked for {stayDates}. Pricing and taxes come from the backend.</Notice>}
    {selectableCategories.map((availabilityEntry) => {
      const category = availabilityEntry.category || availabilityEntry;
      const categoryId = category._id || category.categoryId;
      const canBook = Boolean(availability) && availabilityEntry.availableCount > 0 && availabilityEntry.meetsOccupancyRequest !== false && availabilityEntry.meetsRoomCountRequest !== false;
      const isSelected = (selectedCategory?.category?._id || selectedCategory?._id) === categoryId;
      return <Pressable key={categoryId} disabled={!canBook} onPress={() => setSelectedCategory(availabilityEntry)}>
        <Card style={isSelected ? styles.selectedCard : null}>
          <Text style={styles.hotelName}>{category.name || 'Room category'}</Text>
          <Text style={styles.muted}>{availability ? `${availabilityEntry.availableCount} room(s) available` : category.description || 'Check dates to see availability'}</Text>
          {availabilityEntry.minStayTotal !== undefined && <Text style={styles.price}>From {money(availabilityEntry.minStayTotal)} for {availabilityEntry.numberOfNights} night(s)</Text>}
          {!availability && category.basePrice !== undefined && <Text style={styles.price}>Base rate {money(category.basePrice)} / night</Text>}
          <Text style={styles.linkText}>{!availability ? 'Availability required' : !canBook ? 'Does not meet this stay' : isSelected ? 'Selected' : 'Select room'}</Text>
        </Card>
      </Pressable>;
    })}
    {!!availability && !!selectedCategory && !confirmed && <>
      <Title eyebrow="Guest details">Who is checking in?</Title>
      <Field label="Guest name" value={guest.name} onChangeText={(value) => setGuest({ ...guest, name: value })} placeholder={session?.user?.name || 'Full name'} />
      <Field label="Mobile number" value={guest.phone} onChangeText={(value) => setGuest({ ...guest, phone: value })} placeholder="10-digit number" keyboardType="phone-pad" />
      <Field label="Email" value={guest.email} onChangeText={(value) => setGuest({ ...guest, email: value })} placeholder={session?.user?.email || 'Email'} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Coupon code" value={couponCode} onChangeText={setCouponCode} placeholder="Optional" autoCapitalize="characters" />
      <Notice>Room-only meal plan selected. Add-on services are not part of this booking API workflow yet.</Notice>
      <Button title={busy ? 'Creating booking…' : 'Confirm booking'} onPress={createBooking} busy={busy} />
    </>}
    {confirmed?.booking && <Card>
      <Text style={styles.sectionLabel}>BOOKING CONFIRMED</Text>
      <Text style={styles.hotelName}>Reference {confirmed.booking.bookingNumber || confirmed.booking._id}</Text>
      <Text style={styles.bodyText}>{stayDates}</Text>
      <Text style={styles.price}>Total {money(confirmed.booking.totalAmount)}</Text>
      <Text style={styles.muted}>Payment status: {confirmed.booking.paymentStatus || 'UNPAID'}</Text>
      <Button title={busy ? 'Saving…' : 'Pay at Hotel'} secondary onPress={payAtHotel} busy={busy} />
    </Card>}
    {message ? <Notice>{message}</Notice> : null}
    {!!hotelServices.length && <Text style={styles.muted}>Services can be requested after booking where supported by hotel operations.</Text>}
  </Page>;
}

const bookingGroups = ['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED'];

export function BookingsScreen({ navigation }) {
  const [bookings, setBookings] = useState([]);
  const [activeGroup, setActiveGroup] = useState('UPCOMING');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true); setError('');
    try { const result = await hotelApi.myBookings({ page: 1, limit: 50 }); setBookings(result.bookings || []); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []);

  const visible = useMemo(() => bookings.filter((booking) => {
    const status = String(booking.bookingStatus || booking.status || '').toUpperCase();
    if (activeGroup === 'CANCELLED') return status === 'CANCELLED';
    if (activeGroup === 'COMPLETED') return status === 'CHECKED_OUT' || status === 'COMPLETED';
    if (activeGroup === 'ONGOING') return status === 'CHECKED_IN' || status === 'IN_HOUSE';
    return !['CANCELLED', 'CHECKED_OUT', 'COMPLETED', 'CHECKED_IN', 'IN_HOUSE'].includes(status);
  }), [bookings, activeGroup]);

  return <Page>
    <Title eyebrow="Your account">My bookings</Title>
    <View style={styles.segmentRow}>{bookingGroups.map((group) => <Pressable key={group} onPress={() => setActiveGroup(group)} style={[styles.segment, activeGroup === group && styles.segmentActive]}><Text style={[styles.segmentText, activeGroup === group && styles.segmentTextActive]}>{group[0] + group.slice(1).toLowerCase()}</Text></Pressable>)}</View>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {busy && <Notice>Loading your reservations…</Notice>}
    {!visible.length && !busy && <Notice>No {activeGroup.toLowerCase()} bookings found.</Notice>}
    {visible.map((booking) => <Pressable key={booking._id} onPress={() => navigation.navigate('BookingDetail', { bookingId: booking._id })}>
      <Card style={styles.bookingCard}>
        <Text style={styles.sectionLabel}>{booking.bookingNumber || 'RESERVATION'}</Text>
        <Text style={styles.hotelName}>{booking.property?.name || booking.hotelName || 'Hotel stay'}</Text>
        <Text style={styles.muted}>{formatDate(booking.checkIn)}  →  {formatDate(booking.checkOut)}</Text>
        <View style={styles.rowBetween}><Text style={styles.status}>{booking.bookingStatus || booking.status}</Text><Text style={styles.price}>{money(booking.totalAmount)}</Text></View>
        <Text style={styles.muted}>Payment: {booking.paymentStatus || 'Not available'}  ·  View details ›</Text>
      </Card>
    </Pressable>)}
    <Button title={busy ? 'Refreshing…' : 'Refresh bookings'} secondary onPress={load} busy={busy} />
  </Page>;
}

export function BookingDetailScreen({ route }) {
  const { bookingId } = route.params;
  const [data, setData] = useState(null);
  const [payments, setPayments] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true); setError('');
    try { const result = await hotelApi.booking(bookingId); setData(result); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, [bookingId]);
  const booking = data?.booking || data;

  async function showPayments() {
    try {
      const result = await hotelApi.payments(bookingId);
      setPayments(result);
      Alert.alert('Payment details', JSON.stringify(result.payments || result, null, 2).slice(0, 900));
    } catch (e) { setError(getErrorMessage(e)); }
  }
  async function showInvoice() {
    try { const result = await hotelApi.invoice(bookingId); Alert.alert('Invoice', JSON.stringify(result.invoice || result, null, 2).slice(0, 900)); }
    catch (e) { setError(getErrorMessage(e)); }
  }
  function cancel() {
    Alert.alert('Cancel booking?', 'The backend will enforce the booking cancellation rules and refund workflow.', [
      { text: 'Keep booking', style: 'cancel' },
      { text: 'Request cancellation', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await hotelApi.cancelBooking(bookingId, 'Customer requested cancellation'); await load(); }
        catch (e) { setError(getErrorMessage(e)); }
        finally { setBusy(false); }
      } },
    ]);
  }

  return <Page>
    <Title eyebrow="Reservation">{booking?.bookingNumber || 'Booking details'}</Title>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {busy && !booking ? <Notice>Loading booking details…</Notice> : null}
    {booking && <>
      <Card>
        <Text style={styles.hotelName}>{booking.property?.name || booking.hotelName || 'Hotel stay'}</Text>
        <Text style={styles.bodyText}>{formatDate(booking.checkIn)}  →  {formatDate(booking.checkOut)}</Text>
        <Text style={styles.bodyText}>{booking.adults || 1} adults · {booking.children || 0} children · {booking.numberOfRooms || 1} room(s)</Text>
        <Text style={styles.status}>{booking.bookingStatus || booking.status} · {booking.paymentStatus || 'PAYMENT UNKNOWN'}</Text>
        <Text style={styles.price}>{money(booking.totalAmount)}</Text>
      </Card>
      {(data?.rooms || data?.bookingRooms || []).map((room, index) => <Card key={room._id || index}><Text style={styles.hotelName}>{room.category?.name || room.room?.category?.name || 'Room'}</Text><Text style={styles.muted}>{room.mealPlan || 'ROOM_ONLY'}</Text></Card>)}
      <Card><Text style={styles.sectionLabel}>GUEST</Text><Text style={styles.bodyText}>{data?.guest?.name || booking.guest?.name || 'Guest details are available at the hotel.'}</Text></Card>
      <Button title="View payment details" secondary onPress={showPayments} />
      <Button title="View invoice" secondary onPress={showInvoice} />
      {!['CANCELLED', 'CHECKED_OUT', 'COMPLETED'].includes(String(booking.bookingStatus || '').toUpperCase()) && <Button title="Cancel booking" onPress={cancel} />}
      {payments ? <Notice>Payment details loaded from the customer booking endpoint.</Notice> : null}
    </>}
  </Page>;
}

export function SavedHotelsScreen() {
  return <Page>
    <Title eyebrow="Saved collection">Saved hotels</Title>
    <Notice>The backend currently has no customer favorites endpoint. Saved hotels are not synchronized across devices, so this app does not store or present local-only favorites as account data.</Notice>
  </Page>;
}

export function ProfileScreen() {
  const { session, logout } = useAuth();
  const [profile, setProfile] = useState({ name: session?.user?.name || '', phone: session?.user?.phone || '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    hotelApi.profile().then((result) => {
      const user = result.user || result;
      if (active) setProfile({ name: user.name || '', phone: user.phone || '' });
    }).catch((e) => { if (active) setError(getErrorMessage(e)); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (!isValidMobileNumber(sanitizeMobileNumber(profile.phone), true)) {
      setError('Enter a mobile number with exactly 10 digits, or leave it blank.');
      return;
    }
    setBusy(true); setError(''); setMessage('');
    try { await hotelApi.updateProfile({ ...profile, phone: sanitizeMobileNumber(profile.phone) || null }); setMessage('Profile updated.'); }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  return <Page>
    <Title eyebrow="Your account">Profile</Title>
    <Card><Text style={styles.sectionLabel}>ACCOUNT</Text><Text style={styles.bodyText}>{session?.user?.email || ''}</Text></Card>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {message ? <Notice>{message}</Notice> : null}
    <Field label="Name" value={profile.name} onChangeText={(value) => setProfile({ ...profile, name: value })} />
    <Field label="Mobile" value={profile.phone} onChangeText={(value) => setProfile({ ...profile, phone: value })} keyboardType="phone-pad" />
    <Button title="Save profile" onPress={save} busy={busy} />
    <Notice>Password reset is available from the sign-in screen. Notification preferences and saved guest profiles are not exposed by the current customer API.</Notice>
    <Button title="Sign out" secondary onPress={logout} />
  </Page>;
}

const styles = StyleSheet.create({
  homeTop: { backgroundColor: colors.wine, padding: 22, marginHorizontal: -20, marginTop: -16, marginBottom: 18 },
  eyebrow: { color: colors.brass, fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  homeTitle: { color: colors.white, fontSize: 28, fontWeight: '700', marginTop: 8 },
  hotelCard: { padding: 0, overflow: 'hidden' },
  hotelImage: { width: '100%', height: 172 },
  hotelInfo: { padding: 14 },
  hotelName: { color: colors.ink, fontSize: 17, fontWeight: '700', marginBottom: 5 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 3 },
  description: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 9 },
  linkText: { color: colors.wine, fontWeight: '700', marginTop: 10, fontSize: 13 },
  rowFields: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1 },
  detailImage: { width: '100%', height: 220, marginBottom: 20, borderRadius: 6 },
  sectionLabel: { color: colors.wine, fontWeight: '700', letterSpacing: 1.2, fontSize: 10, marginBottom: 7 },
  bodyText: { color: colors.ink, fontSize: 14, lineHeight: 21, marginTop: 3 },
  selectedCard: { borderColor: colors.wine, borderWidth: 2 },
  price: { color: colors.wine, fontSize: 17, fontWeight: '700', marginTop: 8 },
  segmentRow: { flexDirection: 'row', gap: 4, marginBottom: 16 },
  segment: { flex: 1, minHeight: 38, borderRadius: 4, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3, backgroundColor: colors.sand },
  segmentActive: { backgroundColor: colors.wine },
  segmentText: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  segmentTextActive: { color: colors.white },
  bookingCard: { padding: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  status: { color: colors.green, fontWeight: '700', fontSize: 12, marginTop: 10 },
});