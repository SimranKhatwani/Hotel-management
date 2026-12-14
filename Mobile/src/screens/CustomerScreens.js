import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bell, CalendarDays, KeyRound, Utensils } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { authApi, hotelApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { isValidMobileNumber, sanitizeMobileNumber } from '../utils/inputValidation';
import { colors, radius, space, typography } from '../theme';
import { Button, Card, DateField, Field, HotelImage, LinkButton, Notice, Title } from '../components/ui';
import CustomerShell from '../components/CustomerShell';
import CustomerDiningMenusCard from '../components/CustomerDiningMenusCard';
import { getPropertyImage, getRoomImage, hotelImages } from '../assets/hotelImages';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const firstImage = (record, index = 0) => getPropertyImage(record, index);
const recordName = (record) => record?.hotelName || record?.name || record?.property?.name || 'Hotel';
const recordId = (record) => record?._id || record?.id || record?.propertyId;
const cmsImage = (item, fallback) => item?.coverImage || (Array.isArray(item?.images) && item.images[0]) || item?.imageUrl || item?.image || fallback;
const formatDate = (value) => value ? new Date(value).toLocaleDateString() : 'Not set';
const nextDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};
const nextDayFrom = (iso, offset = 1) => {
  const base = iso ? new Date(iso) : new Date();
  if (Number.isNaN(base.getTime())) return nextDate(offset);
  base.setDate(base.getDate() + offset);
  return base.toISOString().slice(0, 10);
};

function HotelCard({ hotel, onPress, index = 0 }) {
  return <Pressable onPress={onPress}>
    <Card style={styles.hotelCard}>
      <HotelImage uri={firstImage(hotel, index)} fallback={recordName(hotel)} style={styles.hotelImage} />
      <View style={styles.hotelInfo}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.hotelName}>{recordName(hotel)}</Text>
          {!!hotel.rating && <Text style={styles.rating}>★ {hotel.rating}</Text>}
        </View>
        <Text style={styles.muted}>{[hotel.city, hotel.state, hotel.country].filter(Boolean).join(', ') || 'India'}</Text>
        {!!hotel.description && <Text numberOfLines={2} style={styles.description}>{hotel.description}</Text>}
        <View style={styles.amenityRow}>{(hotel.amenities || []).slice(0, 3).map((amenity, amenityIndex) => <Text style={styles.amenity} key={`${amenity}-${amenityIndex}`}>{typeof amenity === 'string' ? amenity : amenity.name}</Text>)}</View>
        <Text style={styles.linkText}>View hotel</Text>
      </View>
    </Card>
  </Pressable>;
}

export function CustomerHomeScreen({ navigation }) {
  const [hotels, setHotels] = useState([]);
  const [cmsItems, setCmsItems] = useState([]);
  const [destination, setDestination] = useState('');
  const [dates, setDates] = useState({ checkIn: nextDate(3), checkOut: nextDate(5), adults: '2', children: '0', numberOfRooms: '1' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(params = {}) {
    setBusy(true); setError('');
    try {
      const result = await hotelApi.hotels({ limit: 6, ...params });
      const loadedHotels = result.hotels || [];
      setHotels(loadedHotels);
      const leadId = recordId(loadedHotels[0]);
      if (leadId) {
        try {
          const cmsRes = await hotelApi.websiteContent(leadId, { limit: 60 });
          setCmsItems(cmsRes.contents || cmsRes.items || []);
        } catch {
          setCmsItems([]);
        }
      }
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); }, []);

  const heroBanner = cmsItems.find((item) => item.type === 'BANNER');
  const diningHighlights = cmsItems.filter((item) => item.type === 'DINING').slice(0, 2);
  const offers = cmsItems.filter((item) => item.type === 'OFFER');
  const patronNotes = cmsItems.filter((item) => item.type === 'PATRON_NOTE');

  async function handleSearchStays() {
    setBusy(true);
    setError('');
    try {
      const checkInStr = String(dates.checkIn || nextDate(3)).trim();
      let checkOutStr = String(dates.checkOut || nextDate(5)).trim();
      if (checkOutStr <= checkInStr) {
        const d = new Date(checkInStr);
        if (!Number.isNaN(d.getTime())) {
          d.setDate(d.getDate() + 1);
          checkOutStr = d.toISOString().slice(0, 10);
        }
      }
      const normalizedSearch = {
        checkIn: checkInStr,
        checkOut: checkOutStr,
        adults: String(Math.max(1, Number(dates.adults || 2))),
        children: String(Math.max(0, Number(dates.children || 0))),
        numberOfRooms: String(Math.max(1, Number(dates.numberOfRooms || 1))),
      };
      setDates(normalizedSearch);

      const trimmedDest = destination.trim();
      const result = await hotelApi.hotels({ limit: 30, search: trimmedDest || undefined });
      const matched = result.hotels || [];
      if (matched.length) setHotels(matched);

      if (matched.length === 1) {
        navigation.navigate('SuiteResults', {
          destination: trimmedDest,
          initialHotels: matched,
          bookingSearch: normalizedSearch,
          searchTimestamp: Date.now(),
        });
      } else {
        navigation.navigate('SuiteResults', {
          destination: trimmedDest,
          initialHotels: matched,
          bookingSearch: normalizedSearch,
          searchTimestamp: Date.now(),
        });
      }
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return <CustomerShell navigation={navigation} activeKey="home" title="Home" subtitle="Aurelia Palaces Collection">
    <View style={styles.homeHero}>
      <HotelImage uri={cmsImage(heroBanner, hotelImages.jaipur)} style={StyleSheet.absoluteFill} fallback="JAIPUR PALACE" />
      <View style={styles.heroShade} />
      <View style={styles.heroCopy}>
        <Text style={styles.eyebrow}>{(heroBanner?.tag || 'A PRIVATE WORLD AWAITS').toUpperCase()}</Text>
        <Text style={styles.homeTitle}>{heroBanner?.title || 'Find your next stay.'}</Text>
        <Text style={styles.heroSubtitle}>{heroBanner?.shortDescription || heroBanner?.subtitle || heroBanner?.description || 'Heritage palaces. Thoughtful stays.'}</Text>
      </View>
    </View>
    <View style={styles.searchPanel}>
      <Text style={styles.searchHeading}>Plan your stay</Text>
      <Field label="Destination" value={destination} onChangeText={setDestination} placeholder="City or hotel name" />
      <View style={styles.rowFields}>
        <View style={styles.halfField}>
          <DateField
            label="Check-in"
            value={dates.checkIn}
            minDate={nextDate(0)}
            onChange={(value) => setDates({ ...dates, checkIn: value, checkOut: dates.checkOut <= value ? nextDayFrom(value, 1) : dates.checkOut })}
          />
        </View>
        <View style={styles.halfField}>
          <DateField
            label="Check-out"
            value={dates.checkOut}
            minDate={nextDayFrom(dates.checkIn, 1)}
            onChange={(value) => setDates({ ...dates, checkOut: value })}
          />
        </View>
      </View>
      <View style={styles.guestControl}>
        <View style={styles.halfField}><Field label="Adults" value={dates.adults} onChangeText={(value) => setDates({ ...dates, adults: value })} keyboardType="number-pad" /></View>
        <View style={styles.halfField}><Field label="Children" value={dates.children} onChangeText={(value) => setDates({ ...dates, children: value })} keyboardType="number-pad" /></View>
        <View style={styles.halfField}><Field label="Rooms" value={dates.numberOfRooms} onChangeText={(value) => setDates({ ...dates, numberOfRooms: value.replace(/[^\d]/g, '') })} placeholder="1" keyboardType="number-pad" /></View>
      </View>
      <Button title={busy ? 'Searching stays…' : 'Search stays'} compact busy={busy} onPress={handleSearchStays} />
    </View>
    <Title eyebrow="The collection" subtitle="A considered selection of India's most remarkable stays.">Featured palaces</Title>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {!hotels.length && !busy ? <Notice>No published stays matched yet.</Notice> : null}
    {hotels.slice(0, 4).map((hotel, index) => <HotelCard key={recordId(hotel)} hotel={hotel} index={index} onPress={() => navigation.navigate('HotelDetail', { hotel, bookingSearch: dates })} />)}

    {!!offers.length && <>
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Current Offers</Text><Text style={styles.muted}>Direct privileges published by the palace.</Text></View>
      {offers.slice(0, 2).map((offer) => (
        <Card key={offer._id} style={styles.serviceCard}>
          {!!cmsImage(offer, null) && <HotelImage uri={cmsImage(offer)} style={styles.serviceImage} fallback={offer.title} />}
          <View style={{ padding: 12 }}>
            {!!offer.badge && <Text style={styles.eyebrow}>{offer.badge.toUpperCase()}</Text>}
            <Text style={styles.hotelName}>{offer.title}</Text>
            {!!(offer.shortDescription || offer.subtitle || offer.description) && <Text style={styles.muted}>{offer.shortDescription || offer.subtitle || offer.description}</Text>}
          </View>
        </Card>
      ))}
    </>}

    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Dining &amp; Culinary</Text><Text style={styles.muted}>Signature restaurants, high teas and poolside dining.</Text></View>
    <View style={styles.experienceRow}>
      {(diningHighlights.length ? diningHighlights : [{ _id: 'default-dining', title: 'Darbar Courtyard Dining', category: 'Fine Dining' }]).map((diningItem) => (
        <Pressable
          key={diningItem._id}
          style={styles.experienceCard}
          disabled={!hotels[0]}
          onPress={() => hotels[0] && navigation.navigate('HotelDetail', { hotel: hotels[0], bookingSearch: dates, diningId: diningItem._id })}
        >
          <HotelImage uri={cmsImage(diningItem, hotelImages.dining)} style={styles.experienceImage} fallback="FINE DINING" />
          <View style={{ padding: 10 }}>
            {!!diningItem?.category && <Text style={styles.eyebrow}>{diningItem.category.toUpperCase()}</Text>}
            <Text style={[styles.experienceLabel, { padding: 0, marginTop: 2 }]}>{diningItem?.title || 'Fine dining'}</Text>
            {!!(diningItem?.cuisineType || diningItem?.openingHours) && (
              <Text style={styles.muted} numberOfLines={2}>
                {[diningItem.cuisineType, diningItem.openingHours].filter(Boolean).join(' · ')}
              </Text>
            )}
          </View>
        </Pressable>
      ))}
    </View>

    {!!patronNotes.length && <>
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Notes from our Patrons</Text></View>
      {patronNotes.slice(0, 2).map((note) => (
        <Card key={note._id}>
          <Text style={styles.description}>“{note.description || note.subtitle}”</Text>
          <Text style={styles.muted}>— {note.patronName || note.title}{note.rating ? ` · ★ ${note.rating}` : ''}</Text>
        </Card>
      ))}
    </>}

    <Button title={busy ? 'Loading stays…' : 'Explore the collection'} secondary onPress={() => navigation.navigate('Explore', { bookingSearch: dates })} />
  </CustomerShell>;
}

export function ExploreScreen({ navigation, route }) {
  const initialQuery = route.params?.query || '';
  const incomingSearch = route.params?.bookingSearch || null;
  const [query, setQuery] = useState(initialQuery);
  const [hotels, setHotels] = useState([]);
  const [availableCities, setAvailableCities] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [city, setCity] = useState('');

  async function search(nextCity = city, nextQuery = query) {
    setCity(nextCity);
    setBusy(true); setError('');
    try {
      const result = await hotelApi.hotels({
        search: (nextQuery || '').trim() || undefined,
        city: nextCity || undefined,
        limit: 30,
      });
      const fetched = result.hotels || [];
      setHotels(fetched);
      if (!nextCity && !(nextQuery || '').trim()) {
        const cities = [...new Set(fetched.map((h) => String(h.city || '').trim()).filter(Boolean))];
        setAvailableCities(cities);
      }
    }
    catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    hotelApi.hotels({ limit: 50 }).then((res) => {
      const allHotels = res.hotels || [];
      const cities = [...new Set(allHotels.map((h) => String(h.city || '').trim()).filter(Boolean))];
      if (cities.length) setAvailableCities(cities);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    const q = route.params?.query ?? '';
    setQuery(q);
    search('', q);
  }, [route.params?.searchTimestamp, route.params?.query]);

  const cityFilters = ['All stays', ...availableCities];

  return <CustomerShell navigation={navigation} activeKey="explore" title="Explore Hotels" subtitle="Published properties across our collection">
    <Title eyebrow="Explore the collection" subtitle="Find a sanctuary for your next journey.">Remarkable stays</Title>
    {!!incomingSearch && (
      <Notice>
        Stay window: {incomingSearch.checkIn} → {incomingSearch.checkOut} · {incomingSearch.adults || 2} Adult(s), {incomingSearch.children || 0} Child · {incomingSearch.numberOfRooms || 1} Room(s)
      </Notice>
    )}
    <View style={styles.exploreSearch}>
      <View style={styles.exploreSearchField}><Field label="Destination or property" value={query} onChangeText={setQuery} placeholder="Search hotels and cities" /></View>
      <Button title={busy ? 'Searching…' : 'Search'} compact onPress={() => search(city, query)} disabled={busy} />
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
      {cityFilters.map((filter) => <Pressable key={filter} onPress={() => search(filter === 'All stays' ? '' : filter, query)} style={[styles.filterChip, (city === filter || (!city && filter === 'All stays')) && styles.filterChipActive]}><Text style={[styles.filterLabel, (city === filter || (!city && filter === 'All stays')) && styles.filterLabelActive]}>{filter}</Text></Pressable>)}
    </ScrollView>
    {error ? <Notice tone="error">{error}</Notice> : null}
    {!hotels.length && !busy && <Notice>No published properties found.</Notice>}
    {hotels.map((hotel, index) => <HotelCard key={recordId(hotel)} hotel={hotel} index={index} onPress={() => navigation.navigate('HotelDetail', { hotel, bookingSearch: incomingSearch, autoFocusRooms: Boolean(incomingSearch) })} />)}
  </CustomerShell>;
}

export function SuiteSearchResultsScreen({ navigation, route }) {
  const initialSearch = route.params?.bookingSearch || {
    checkIn: nextDate(3),
    checkOut: nextDate(5),
    adults: '2',
    children: '0',
    numberOfRooms: '1',
  };
  const [destination, setDestination] = useState(route.params?.destination || '');
  const [searchState, setSearchState] = useState({
    checkIn: initialSearch.checkIn || nextDate(3),
    checkOut: initialSearch.checkOut || nextDate(5),
    adults: String(initialSearch.adults || '2'),
    children: String(initialSearch.children || '0'),
    numberOfRooms: String(initialSearch.numberOfRooms || '1'),
  });
  const [results, setResults] = useState([]);
  const [hotelsList, setHotelsList] = useState(route.params?.initialHotels || []);
  const [selectedHotelFilter, setSelectedHotelFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('recommended');
  const [showFilters, setShowFilters] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  async function runSuiteSearch(overrideDest = destination, overrideDates = searchState) {
    setBusy(true);
    setError('');
    try {
      const checkInStr = String(overrideDates.checkIn || nextDate(3)).trim();
      let checkOutStr = String(overrideDates.checkOut || nextDate(5)).trim();
      if (checkOutStr <= checkInStr) {
        const d = new Date(checkInStr);
        if (!Number.isNaN(d.getTime())) {
          d.setDate(d.getDate() + 1);
          checkOutStr = d.toISOString().slice(0, 10);
        }
      }
      const normalized = {
        checkIn: checkInStr,
        checkOut: checkOutStr,
        adults: String(Math.max(1, Number(overrideDates.adults || 2))),
        children: String(Math.max(0, Number(overrideDates.children || 0))),
        numberOfRooms: String(Math.max(1, Number(overrideDates.numberOfRooms || 1))),
      };
      setSearchState(normalized);

      const hRes = await hotelApi.hotels({
        limit: 20,
        search: (overrideDest || '').trim() || undefined,
      });
      const matchedHotels = hRes.hotels || [];
      setHotelsList(matchedHotels);

      const availabilityPayloads = await Promise.all(
        matchedHotels.slice(0, 6).map(async (hotel) => {
          const propId = recordId(hotel);
          try {
            const avail = await hotelApi.availability(propId, {
              checkIn: normalized.checkIn,
              checkOut: normalized.checkOut,
              adults: Number(normalized.adults),
              children: Number(normalized.children),
              numberOfRooms: Number(normalized.numberOfRooms),
            });
            return (avail.categories || []).map((entry) => ({
              hotel,
              entry,
              category: entry.category || entry,
            }));
          } catch {
            return [];
          }
        })
      );

      setResults(availabilityPayloads.flat());
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const incomingDates = route.params?.bookingSearch || initialSearch;
    const incomingDest = route.params?.destination || '';
    const nextDates = {
      checkIn: incomingDates.checkIn || nextDate(3),
      checkOut: incomingDates.checkOut || nextDate(5),
      adults: String(incomingDates.adults || '2'),
      children: String(incomingDates.children || '0'),
      numberOfRooms: String(incomingDates.numberOfRooms || '1'),
    };
    setDestination(incomingDest);
    setSearchState(nextDates);
    setSelectedHotelFilter('ALL');
    runSuiteSearch(incomingDest, nextDates);
  }, [route.params?.searchTimestamp]);

  const requestedRooms = Math.max(1, Number(searchState.numberOfRooms || 1));

  const visibleSuites = useMemo(() => {
    const filtered = results.filter(({ hotel }) =>
      selectedHotelFilter === 'ALL' ? true : String(recordId(hotel)) === String(selectedHotelFilter)
    );
    if (sortBy === 'price-asc') {
      return [...filtered].sort(
        (a, b) =>
          Number(a.entry.baseCategoryAverageNightlyRate ?? a.category.basePrice ?? 0) -
          Number(b.entry.baseCategoryAverageNightlyRate ?? b.category.basePrice ?? 0)
      );
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort(
        (a, b) =>
          Number(b.entry.baseCategoryAverageNightlyRate ?? b.category.basePrice ?? 0) -
          Number(a.entry.baseCategoryAverageNightlyRate ?? a.category.basePrice ?? 0)
      );
    }
    return filtered;
  }, [results, selectedHotelFilter, sortBy]);

  return (
    <CustomerShell navigation={navigation} activeKey="explore" title="Available Rooms & Suites" subtitle={`${searchState.checkIn} → ${searchState.checkOut}`} showBack>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Title
            eyebrow={hotelsList.length === 1 ? `${recordName(hotelsList[0])} · ${hotelsList[0]?.city || ''}` : 'Palace Suites & Chambers'}
            subtitle={`${searchState.checkIn} → ${searchState.checkOut} · ${searchState.adults} Adults, ${searchState.children} Child · ${requestedRooms} Room(s)`}
          >
            Available Rooms &amp; Suites
          </Title>
        </View>
        <Button
          title={showFilters ? 'Hide' : 'Edit Dates'}
          compact
          secondary
          onPress={() => setShowFilters((v) => !v)}
        />
      </View>

      {showFilters && (
        <View style={styles.searchPanel}>
          <Field
            label="Destination or hotel"
            value={destination}
            onChangeText={setDestination}
            placeholder="City or hotel name"
          />
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <DateField
                label="Check-in"
                value={searchState.checkIn}
                minDate={nextDate(0)}
                onChange={(v) => setSearchState({ ...searchState, checkIn: v, checkOut: searchState.checkOut <= v ? nextDayFrom(v, 1) : searchState.checkOut })}
              />
            </View>
            <View style={styles.halfField}>
              <DateField
                label="Check-out"
                value={searchState.checkOut}
                minDate={nextDayFrom(searchState.checkIn, 1)}
                onChange={(v) => setSearchState({ ...searchState, checkOut: v })}
              />
            </View>
          </View>
          <View style={styles.guestControl}>
            <View style={styles.halfField}>
              <Field label="Adults" value={searchState.adults} onChangeText={(v) => setSearchState({ ...searchState, adults: v })} keyboardType="number-pad" />
            </View>
            <View style={styles.halfField}>
              <Field label="Children" value={searchState.children} onChangeText={(v) => setSearchState({ ...searchState, children: v })} keyboardType="number-pad" />
            </View>
            <View style={styles.halfField}>
              <Field label="Rooms" value={searchState.numberOfRooms} onChangeText={(v) => setSearchState({ ...searchState, numberOfRooms: v.replace(/[^\d]/g, '') })} placeholder="1" keyboardType="number-pad" />
            </View>
          </View>
          <Button title={busy ? 'Checking...' : 'Check Availability'} compact busy={busy} onPress={() => runSuiteSearch(destination, searchState)} />
        </View>
      )}

      {hotelsList.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
          <Pressable
            onPress={() => setSelectedHotelFilter('ALL')}
            style={[styles.filterChip, selectedHotelFilter === 'ALL' && styles.filterChipActive]}
          >
            <Text style={[styles.filterLabel, selectedHotelFilter === 'ALL' && styles.filterLabelActive]}>
              All Properties ({hotelsList.length})
            </Text>
          </Pressable>
          {hotelsList.map((h) => {
            const hId = recordId(h);
            const active = String(selectedHotelFilter) === String(hId);
            return (
              <Pressable
                key={hId}
                onPress={() => setSelectedHotelFilter(hId)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>
                  {recordName(h)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
        {[
          { key: 'recommended', label: 'Recommended' },
          { key: 'price-asc', label: 'Tariff: Low to High' },
          { key: 'price-desc', label: 'Tariff: High to Low' },
        ].map((opt) => {
          const active = sortBy === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setSortBy(opt.key)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {busy && !visibleSuites.length ? <Notice>Checking live suite availability for {searchState.checkIn} → {searchState.checkOut}…</Notice> : null}
      {!busy && !visibleSuites.length ? (
        <Notice>No rooms matched this search. Try editing dates, destination, or room count.</Notice>
      ) : null}

      {visibleSuites.map(({ hotel, entry, category }, idx) => {
        const categoryId = category._id || category.categoryId;
        const availCount = Number(entry.availableCount || 0);
        const canBook =
          availCount >= requestedRooms &&
          entry.meetsOccupancyRequest !== false &&
          entry.meetsRoomCountRequest !== false;
        const nightlyRate = Number(entry.baseCategoryAverageNightlyRate ?? category.basePrice ?? 0);
        const stayTotal = Number(entry.minStayTotal ?? nightlyRate) * requestedRooms;
        const nights = Number(entry.numberOfNights || 1);
        const dynamicRuleActive = category.basePrice !== undefined && nightlyRate !== Number(category.basePrice);

        return (
          <Card key={`${recordId(hotel)}-${categoryId}-${idx}`} style={styles.roomCard}>
            {Array.isArray(category.images) && category.images.length > 1 ? (
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
                {category.images.slice(0, 3).map((imgUrl, imgIdx) => (
                  <HotelImage
                    key={`${categoryId}-sr-${imgIdx}`}
                    uri={imgUrl}
                    style={[styles.roomImage, { width: 320 }]}
                    fallback={category.name || 'PALACE SUITE'}
                  />
                ))}
              </ScrollView>
            ) : (
              <HotelImage
                uri={getRoomImage(category, idx)}
                style={styles.roomImage}
                fallback={category.name || 'PALACE SUITE'}
              />
            )}

            <View style={styles.roomInfo}>
              <Text style={styles.eyebrow}>
                {`${recordName(hotel)}${hotel?.city ? ` · ${hotel.city}` : ''}`.toUpperCase()}
              </Text>
              <Text style={[styles.hotelName, { marginTop: 4 }]}>{category.name || 'Suite'}</Text>
              <Text style={styles.muted}>
                {`${category.maxOccupancy || 2} guests${category.bedConfiguration ? ` · ${category.bedConfiguration}` : ''}${category.sizeSqFt ? ` · ${category.sizeSqFt} sq ft` : ''}`}
              </Text>
              {!!category.description && (
                <Text numberOfLines={2} style={styles.description}>{category.description}</Text>
              )}
              {Array.isArray(category.amenities) && category.amenities.length > 0 && (
                <View style={styles.amenityRow}>
                  {category.amenities.slice(0, 4).map((am, amIdx) => (
                    <Text style={styles.amenity} key={`${categoryId}-am-${amIdx}`}>
                      {typeof am === 'string' ? am : am.name}
                    </Text>
                  ))}
                </View>
              )}

              <Text
                style={[
                  styles.muted,
                  {
                    marginTop: 8,
                    fontWeight: '700',
                    color: canBook ? colors.green : colors.red,
                  },
                ]}
              >
                {canBook
                  ? `${availCount} suite(s) available for ${searchState.checkIn} → ${searchState.checkOut}`
                  : availCount > 0
                  ? `Only ${availCount} suite(s) left (requested ${requestedRooms} or higher guest capacity)`
                  : 'Sold out for selected dates'}
              </Text>

              <View style={[styles.rowBetween, { marginTop: 10 }]}>
                <View>
                  <Text style={styles.price}>{money(nightlyRate)} / night + GST</Text>
                  <Text style={styles.muted}>
                    Est. {money(stayTotal)} ({nights} night{nights === 1 ? '' : 's'}, {requestedRooms} room{requestedRooms === 1 ? '' : 's'})
                  </Text>
                  {dynamicRuleActive && (
                    <Text style={[styles.muted, { color: colors.brass, fontWeight: '600' }]}>
                      Dynamic pricing active (Base {money(category.basePrice)})
                    </Text>
                  )}
                </View>
              </View>

              <View style={[styles.rowFields, { marginTop: 12 }]}>
                <View style={styles.halfField}>
                  <Button
                    title={canBook ? 'Book Suite' : 'Unavailable'}
                    compact
                    disabled={!canBook}
                    onPress={() =>
                      navigation.navigate('HotelDetail', {
                        hotel,
                        bookingSearch: searchState,
                        preselectedCategoryId: categoryId,
                        autoFocusBookingForm: true,
                      })
                    }
                  />
                </View>
                <View style={styles.halfField}>
                  <Button
                    title="Hotel Info"
                    compact
                    secondary
                    onPress={() =>
                      navigation.navigate('HotelDetail', {
                        hotel,
                        bookingSearch: searchState,
                      })
                    }
                  />
                </View>
              </View>
            </View>
          </Card>
        );
      })}
    </CustomerShell>
  );
}

export function HotelDetailScreen({ navigation, route }) {
  const initialHotel = route.params?.hotel;
  const [hotel, setHotel] = useState(initialHotel || null);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [cmsItems, setCmsItems] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [dates, setDates] = useState({
    checkIn: route.params?.bookingSearch?.checkIn || nextDate(3),
    checkOut: route.params?.bookingSearch?.checkOut || nextDate(5),
    adults: route.params?.bookingSearch?.adults || '2',
    children: route.params?.bookingSearch?.children || '0',
    numberOfRooms: route.params?.bookingSearch?.numberOfRooms || '1',
  });
  const [guest, setGuest] = useState({ name: '', phone: '', email: '' });
  const [couponCode, setCouponCode] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [mealPlanCode, setMealPlanCode] = useState('ROOM_ONLY');
  const [paymentMethod, setPaymentMethod] = useState('PAY_AT_HOTEL');
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [tableVenue, setTableVenue] = useState(null);
  const [tableForm, setTableForm] = useState({
    section: 'DINING',
    reservationDate: nextDate(1),
    timeSlot: '07:00 PM (Early Dinner)',
    partySize: '2',
    seatingPreference: 'Courtyard Seating',
    guestName: '',
    guestPhone: '',
    guestEmail: '',
    specialRequests: '',
  });
  const [tableResult, setTableResult] = useState(null);
  const [tableError, setTableError] = useState('');
  const propertyId = recordId(hotel);
  const { session } = useAuth();
  const pageScrollRef = useRef(null);
  const roomsSectionY = useRef(0);
  const bookingFormY = useRef(0);
  const didAutoScroll = useRef(false);

  function openTableModal(item) {
    setTableVenue(item);
    setTableResult(null);
    setTableError('');
    setTableForm({
      section: item?.section || 'DINING',
      reservationDate: dates.checkIn || nextDate(1),
      timeSlot: '07:00 PM (Early Dinner)',
      partySize: '2',
      seatingPreference: item?.facilities?.[0] || 'Courtyard Seating',
      guestName: guest.name || session?.user?.name || '',
      guestPhone: sanitizeMobileNumber(guest.phone || session?.user?.phone || ''),
      guestEmail: guest.email || session?.user?.email || '',
      specialRequests: '',
    });
  }

  async function submitTableReservation() {
    const cleanPhone = sanitizeMobileNumber(tableForm.guestPhone);
    if (!tableForm.guestName.trim()) return setTableError('Guest name is required.');
    if (!isValidMobileNumber(cleanPhone)) return setTableError('Enter a valid 10-digit mobile number.');
    setBusy(true); setTableError('');
    try {
      const res = await hotelApi.createTableReservation({
        propertyId,
        diningContentId: tableVenue?._id,
        section: tableForm.section || 'DINING',
        venueTitle: tableVenue?.title || `${recordName(hotel)} Dining`,
        venueLocation: tableVenue?.location || '',
        guestName: tableForm.guestName.trim(),
        guestPhone: cleanPhone,
        guestEmail: tableForm.guestEmail.trim(),
        reservationDate: tableForm.reservationDate.trim(),
        timeSlot: tableForm.timeSlot,
        partySize: Number(tableForm.partySize || 2),
        seatingPreference: tableForm.seatingPreference,
        specialRequests: tableForm.specialRequests.trim(),
      });
      setTableResult(res?.reservation || res);
    } catch (e) {
      setTableError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    if (!initialHotel?.slug) return undefined;
    hotelApi.hotel(initialHotel.slug).then((result) => { if (active) setHotel(result.hotel || initialHotel); }).catch(() => {});
    return () => { active = false; };
  }, [initialHotel?.slug]);

  useEffect(() => {
    if (!propertyId) return;
    hotelApi.categories(propertyId).then((result) => setCategories(result.categories || [])).catch((e) => setError(getErrorMessage(e)));
    hotelApi.services(propertyId).then((result) => setServices(result.services || [])).catch(() => setServices([]));
    hotelApi.coupons(propertyId).then((result) => setCoupons(result.coupons || [])).catch(() => setCoupons([]));
    hotelApi.websiteContent(propertyId, { limit: 60 }).then((res) => setCmsItems(res.contents || res.items || [])).catch(() => setCmsItems([]));
    hotelApi.availability(propertyId, {
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      adults: Number(dates.adults || 2),
      children: Number(dates.children || 0),
      numberOfRooms: Math.max(1, Number(dates.numberOfRooms || 1)),
    }).then((result) => {
      setAvailability(result);
      if (result.categories) setCategories(result.categories);
      if (route.params?.preselectedCategoryId && Array.isArray(result.categories)) {
        const matchedCat = result.categories.find(
          (entry) => String(entry.category?._id || entry._id || entry.categoryId) === String(route.params.preselectedCategoryId)
        );
        if (matchedCat && matchedCat.availableCount > 0 && matchedCat.meetsOccupancyRequest !== false && matchedCat.meetsRoomCountRequest !== false) {
          setSelectedCategory(matchedCat);
        }
      }
      if (!didAutoScroll.current) {
        if (route.params?.autoFocusBookingForm && bookingFormY.current > 0) {
          didAutoScroll.current = true;
          setTimeout(() => {
            pageScrollRef.current?.scrollTo({ y: Math.max(0, bookingFormY.current - 12), animated: true });
          }, 150);
        } else if (route.params?.autoFocusRooms && roomsSectionY.current > 0) {
          didAutoScroll.current = true;
          setTimeout(() => {
            pageScrollRef.current?.scrollTo({ y: Math.max(0, roomsSectionY.current - 12), animated: true });
          }, 120);
        }
      }
    }).catch(() => {});
  }, [propertyId]);

  async function checkAvailability() {
    setBusy(true); setError(''); setSelectedCategory(null); setConfirmed(null); setPaymentSubmitted(false);
    const requestedRooms = Math.max(1, Number(dates.numberOfRooms || 1));
    try {
      const result = await hotelApi.availability(propertyId, { ...dates, adults: Number(dates.adults), children: Number(dates.children || 0), numberOfRooms: requestedRooms });
      setAvailability(result);
      setCategories(result.categories || categories);
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  async function createBooking() {
    if (!selectedCategory) return setError('Select an available room category first.');
    const guestPhone = sanitizeMobileNumber(guest.phone || session?.user?.phone);
    if (!isValidMobileNumber(guestPhone)) return setError('Enter a guest mobile number with exactly 10 digits.');
    const requestedRooms = Math.max(1, Number(dates.numberOfRooms || 1));
    setBusy(true); setError(''); setMessage(''); setPaymentSubmitted(false);
    try {
      const result = await hotelApi.createBooking({
        propertyId,
        checkIn: dates.checkIn,
        checkOut: dates.checkOut,
        adults: Number(dates.adults),
        children: Number(dates.children),
        rooms: [{ categoryId: selectedCategory.category?._id || selectedCategory._id || selectedCategory.categoryId, quantity: requestedRooms, mealPlan: mealPlanCode }],
        couponCode: couponCode.trim() || undefined,
        guest: { name: guest.name || session?.user?.name, email: guest.email || session?.user?.email, phone: guestPhone },
        source: 'MOBILE_APP',
      });
      const createdBooking = result?.booking;
      if (createdBooking?._id) {
        try {
          const payRes = await hotelApi.createPayment(createdBooking._id, createdBooking.totalAmount, paymentMethod);
          setConfirmed({ ...result, booking: payRes?.booking || createdBooking, payment: payRes?.payment });
          setPaymentSubmitted(true);
          setMessage(
            paymentMethod === 'PAY_AT_HOTEL'
              ? 'Booking confirmed with Pay at Hotel. Payment can be settled at the front desk or online anytime.'
              : `Booking confirmed and paid via ${paymentMethod.replaceAll('_', ' ')}.`
          );
        } catch (payErr) {
          setConfirmed(result);
          setMessage('Booking created. Choose a payment method below to complete payment.');
        }
      } else {
        setConfirmed(result);
      }
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  async function submitBookingPayment() {
    const booking = confirmed?.booking;
    if (!booking?._id) return;
    setBusy(true); setError('');
    try {
      const payRes = await hotelApi.createPayment(booking._id, booking.totalAmount, paymentMethod);
      setConfirmed((prev) => ({
        ...(prev || {}),
        booking: payRes?.booking || { ...booking, paymentStatus: paymentMethod === 'PAY_AT_HOTEL' ? 'UNPAID' : 'PAID' },
        payment: payRes?.payment,
      }));
      setPaymentSubmitted(true);
      setMessage(
        paymentMethod === 'PAY_AT_HOTEL'
          ? 'Pay at Hotel preference recorded. You can settle at check-in or via UPI/Card.'
          : `Payment completed via ${paymentMethod.replaceAll('_', ' ')}. Invoice is available in your account.`
      );
    } catch (e) { setError(getErrorMessage(e)); }
    finally { setBusy(false); }
  }

  const selectableCategories = availability?.categories || categories;
  const stayDates = `${dates.checkIn}  →  ${dates.checkOut}`;
  const [selectedDiningId, setSelectedDiningId] = useState(route.params?.diningId || null);
  const cmsGallery = cmsItems.filter((item) => item.type === 'GALLERY').map((item) => cmsImage(item, null)).filter(Boolean);
  const galleryImages = cmsGallery.length ? [firstImage(hotel), ...cmsGallery] : [firstImage(hotel), hotelImages.suite, hotelImages.dining];
  const allCmsDining = cmsItems.filter((item) => item.type === 'DINING');
  const matchedDining = selectedDiningId ? allCmsDining.find((item) => item._id === selectedDiningId) : null;
  const cmsDining = matchedDining ? [matchedDining] : allCmsDining;

  return <CustomerShell navigation={navigation} activeKey="explore" title={recordName(hotel)} subtitle={hotel?.city || 'Property Details'} showBack scrollRef={pageScrollRef}>
    <View style={styles.galleryWrap}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
        {galleryImages.map((image, index) => <HotelImage key={`${propertyId}-gallery-${index}`} uri={image} property={hotel} index={index} style={styles.detailImage} fallback={recordName(hotel)} />)}
      </ScrollView>
      <View style={styles.galleryLabel}><Text style={styles.galleryLabelText}>THE AURELIA COLLECTION</Text></View>
    </View>
    <Title eyebrow={hotel?.city || 'Published hotel'} subtitle={[hotel?.city, hotel?.state, hotel?.country].filter(Boolean).join(', ')}>{recordName(hotel)}</Title>
    {!!hotel?.description && <Text style={styles.description}>{hotel.description}</Text>}
    {!!hotel?.address && <Text style={styles.muted}>{hotel.address}</Text>}
    {!!hotel?.phone && <Text style={styles.muted}>Contact {hotel.phone}</Text>}
    {!!hotel?.amenities?.length && <Card><Text style={styles.sectionLabel}>THE EXPERIENCE</Text><View style={styles.amenityRow}>{hotel.amenities.map((amenity, index) => <Text style={styles.amenity} key={`${amenity}-${index}`}>{typeof amenity === 'string' ? amenity : amenity.name}</Text>)}</View></Card>}
    {!!hotel?.policies?.length && <Card><Text style={styles.sectionLabel}>PROPERTY POLICIES</Text>{hotel.policies.map((policy, index) => <Text style={styles.bodyText} key={index}>{typeof policy === 'string' ? policy : policy.name || policy.description}</Text>)}</Card>}
    {(cmsDining.length > 0 || services.length > 0) && <>
      <View style={styles.rowBetween}>
        <Title eyebrow="Culinary Collection">{matchedDining ? matchedDining.title : 'Dining & Restaurants'}</Title>
        {matchedDining && allCmsDining.length > 1 && (
          <Button title="Show all dining" compact secondary onPress={() => setSelectedDiningId(null)} />
        )}
      </View>
      <View style={styles.serviceList}>
        {cmsDining.map((item) => (
          <Card key={item._id} style={styles.serviceCard}>
            <HotelImage uri={cmsImage(item, hotelImages.dining)} style={styles.serviceImage} fallback={item.title} />
            <View style={{ padding: 14 }}>
              <Text style={styles.eyebrow}>{item.category ? item.category.toUpperCase() : 'DINING'}</Text>
              <Text style={styles.hotelName}>{item.title}</Text>
              {!!(item.description || item.shortDescription || item.subtitle) && (
                <Text style={styles.muted}>{item.description || item.shortDescription || item.subtitle}</Text>
              )}
              {!!(item.cuisineType || item.openingHours || item.location) && (
                <Text style={[styles.muted, { color: colors.wine, marginTop: 6, fontWeight: '600' }]}>
                  {[item.cuisineType, item.openingHours, item.location].filter(Boolean).join(' · ')}
                </Text>
              )}
              {!!item.menuInformation && (
                <Text style={[styles.muted, { marginTop: 6 }]}>{item.menuInformation}</Text>
              )}
              {Array.isArray(item.facilities) && item.facilities.length > 0 && (
                <View style={styles.amenityRow}>
                  {item.facilities.slice(0, 4).map((fac, idx) => (
                    <Text style={styles.amenity} key={`${item._id}-fac-${idx}`}>{fac}</Text>
                  ))}
                </View>
              )}
              <View style={{ marginTop: 10 }}>
                <Button title="Reserve a Table" compact onPress={() => openTableModal(item)} />
              </View>
            </View>
          </Card>
        ))}
        {services.map((service, index) => (
          <Card key={service._id || index} style={styles.serviceCard}>
            <HotelImage uri={hotelImages.dining} style={styles.serviceImage} fallback="HOTEL SERVICE" />
            <View style={{ padding: 12 }}>
              <Text style={styles.hotelName}>{service.name}</Text>
              {!!service.description && <Text style={styles.muted}>{service.description}</Text>}
              <Text style={styles.price}>{money(service.price)}{service.chargeType ? ` · ${String(service.chargeType).toLowerCase()}` : ''}</Text>
            </View>
          </Card>
        ))}
      </View>
    </>}
    <CustomerDiningMenusCard
      propertyId={propertyId}
      onReserveSection={(sec) =>
        openTableModal({
          title: `${sec.replaceAll('_', ' ')} Table`,
          section: sec,
          location: recordName(hotel),
        })
      }
      onOpenRoomService={() => navigation.navigate('RoomService')}
    />
    <View
      onLayout={(e) => {
        roomsSectionY.current = e.nativeEvent.layout.y;
        if (route.params?.autoFocusRooms && !didAutoScroll.current && availability) {
          didAutoScroll.current = true;
          pageScrollRef.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 12), animated: true });
        }
      }}
    >
      <Title eyebrow="Your stay">Check dates and availability</Title>
    </View>
    <View style={styles.rowFields}>
      <View style={styles.halfField}>
        <DateField
          label="Check-in"
          value={dates.checkIn}
          minDate={nextDate(0)}
          onChange={(value) => setDates({ ...dates, checkIn: value, checkOut: dates.checkOut <= value ? nextDayFrom(value, 1) : dates.checkOut })}
        />
      </View>
      <View style={styles.halfField}>
        <DateField
          label="Check-out"
          value={dates.checkOut}
          minDate={nextDayFrom(dates.checkIn, 1)}
          onChange={(value) => setDates({ ...dates, checkOut: value })}
        />
      </View>
    </View>
    <View style={styles.rowFields}>
      <View style={styles.halfField}><Field label="Adults" value={dates.adults} onChangeText={(value) => setDates({ ...dates, adults: value })} keyboardType="number-pad" /></View>
      <View style={styles.halfField}><Field label="Children" value={dates.children} onChangeText={(value) => setDates({ ...dates, children: value })} keyboardType="number-pad" /></View>
      <View style={styles.halfField}><Field label="Rooms" value={dates.numberOfRooms} onChangeText={(value) => setDates({ ...dates, numberOfRooms: value.replace(/[^\d]/g, '') })} placeholder="1" keyboardType="number-pad" /></View>
    </View>
    <Button title={busy ? 'Checking…' : 'Check availability'} onPress={checkAvailability} busy={busy} />
    {error ? <Notice tone="error">{error}</Notice> : null}
    {!!availability && <Notice>Available for {stayDates}. Rates and taxes are confirmed by the hotel.</Notice>}
    {selectableCategories.map((availabilityEntry, index) => {
      const category = availabilityEntry.category || availabilityEntry;
      const categoryId = category._id || category.categoryId;
      const canBook = Boolean(availability) && availabilityEntry.availableCount > 0 && availabilityEntry.meetsOccupancyRequest !== false && availabilityEntry.meetsRoomCountRequest !== false;
      const isSelected = (selectedCategory?.category?._id || selectedCategory?._id) === categoryId;
      return <Pressable key={categoryId} disabled={!canBook} onPress={() => setSelectedCategory(availabilityEntry)}>
        <Card style={[styles.roomCard, isSelected && styles.selectedCard]}>
          {Array.isArray(category.images) && category.images.length > 1 ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
              {category.images.slice(0, 3).map((imgUrl, imgIdx) => (
                <HotelImage key={`${categoryId}-img-${imgIdx}`} uri={imgUrl} style={[styles.roomImage, { width: 320 }]} fallback={category.name || 'AURELIA SUITE'} />
              ))}
            </ScrollView>
          ) : (
            <HotelImage uri={getRoomImage(category, index)} style={styles.roomImage} fallback={category.name || 'AURELIA SUITE'} />
          )}
          <View style={styles.roomInfo}>
            <Text style={styles.sectionLabel}>THE RESIDENCES</Text>
            <Text style={styles.hotelName}>{category.name || 'Room category'}</Text>
            <Text style={styles.muted}>{category.description || `${category.maxOccupancy || 2} guests · ${category.bedConfiguration || 'Palace accommodation'}`}</Text>
            <Text style={[styles.muted, availability && availabilityEntry.availableCount === 0 && { color: colors.crimson || '#991B1B', fontWeight: '700' }]}>
              {availability
                ? availabilityEntry.availableCount === 0
                  ? 'Rooms Full for selected dates'
                  : `${availabilityEntry.availableCount} room(s) available`
                : 'Check dates for availability'}
            </Text>
            {availabilityEntry.minStayTotal !== undefined && (
              <Text style={styles.price}>
                From {money(Number(availabilityEntry.minStayTotal) * Math.max(1, Number(dates.numberOfRooms || 1)))} · {availabilityEntry.numberOfNights} nights · {Math.max(1, Number(dates.numberOfRooms || 1))} room(s)
              </Text>
            )}
            {!availability && category.basePrice !== undefined && <Text style={styles.price}>From {money(category.basePrice)} / night</Text>}
          </View>
          <Text style={styles.linkText}>
            {!availability
              ? 'Availability required'
              : availabilityEntry.availableCount === 0
              ? 'Rooms Full'
              : !canBook
              ? 'Does not meet this stay'
              : isSelected
              ? 'Selected'
              : 'Select room'}
          </Text>
        </Card>
      </Pressable>;
    })}
    {!!availability && !!selectedCategory && !confirmed && <>
      <View
        onLayout={(e) => {
          bookingFormY.current = e.nativeEvent.layout.y;
          if (route.params?.autoFocusBookingForm && !didAutoScroll.current) {
            didAutoScroll.current = true;
            setTimeout(() => {
              pageScrollRef.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 12), animated: true });
            }, 120);
          }
        }}
      >
        <Title eyebrow="Guest details">Who is checking in?</Title>
      </View>
      <Field label="Guest name" value={guest.name} onChangeText={(value) => setGuest({ ...guest, name: value })} placeholder={session?.user?.name || 'Full name'} />
      <Field label="Mobile number" value={guest.phone} onChangeText={(value) => setGuest({ ...guest, phone: value })} placeholder="10-digit number" keyboardType="phone-pad" />
      <Field label="Email" value={guest.email} onChangeText={(value) => setGuest({ ...guest, email: value })} placeholder={session?.user?.email || 'Email'} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Coupon code" value={couponCode} onChangeText={setCouponCode} placeholder="Optional" autoCapitalize="characters" />
      {coupons.length > 0 && (
        <View style={{ marginBottom: 12 }}>
          <Text style={styles.sectionLabel}>AVAILABLE COUPONS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
            {coupons.map((cp) => {
              const selected = couponCode.trim().toUpperCase() === cp.code;
              const benefit = cp.discountType === 'PERCENTAGE' ? `${cp.discountValue}% OFF` : `${money(cp.discountValue)} OFF`;
              return (
                <Pressable
                  key={cp._id || cp.code}
                  onPress={() => setCouponCode(selected ? '' : cp.code)}
                  style={[styles.filterChip, selected && styles.filterChipActive]}
                >
                  <Text style={[styles.filterLabel, selected && styles.filterLabelActive]}>
                    {cp.code} · {benefit}
                    {cp.minimumBookingAmount > 0 ? ` (Min ${money(cp.minimumBookingAmount)})` : ''}
                    {cp.conditionType === 'FIRST_BOOKING'
                      ? ' · 1st Booking Only'
                      : cp.perUserLimit
                      ? ` · Max ${cp.perUserLimit}×/guest`
                      : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
      <Text style={styles.sectionLabel}>SELECT MEAL PLAN</Text>
      {(() => {
        const mealPlans = selectedCategory.mealPlans || [
          { code: 'ROOM_ONLY', name: 'Room Only', extraPerNight: 0 },
          { code: 'BREAKFAST_INCLUDED', name: 'Breakfast Included', extraPerNight: Number(selectedCategory.category?.breakfastPrice ?? 600) },
        ];
        const chosenMeal = mealPlans.find((m) => m.code === mealPlanCode) || mealPlans[0];
        const stayNights = Number(selectedCategory.numberOfNights || 1);
        const requestedRooms = Math.max(1, Number(dates.numberOfRooms || 1));
        const staySubtotal = (Number(selectedCategory.minStayTotal ?? selectedCategory.category?.basePrice ?? 0) + (Number(chosenMeal?.extraPerNight || 0) * stayNights)) * requestedRooms;
        const gstRate = Number(hotel?.gstRate ?? 12);
        const gstAmount = Math.round((staySubtotal * gstRate) / 100);
        return (
          <>
            <View style={styles.segmentRow}>
              {mealPlans.map((mp) => {
                const active = mealPlanCode === mp.code;
                return (
                  <Pressable
                    key={mp.code}
                    onPress={() => setMealPlanCode(mp.code)}
                    style={[styles.segment, active && styles.segmentActive, { minHeight: 46, paddingVertical: 6 }]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{mp.name}</Text>
                    <Text style={[styles.segmentText, active && styles.segmentTextActive, { fontSize: 9, opacity: 0.9 }]}>
                      {mp.extraPerNight > 0 ? `+${money(mp.extraPerNight)} / night` : 'Included'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Notice>Subtotal: {money(staySubtotal)} + GST ({gstRate}%): {money(gstAmount)} = Est. {money(staySubtotal + gstAmount)} ({requestedRooms} room{requestedRooms === 1 ? '' : 's'}, {stayNights} night{stayNights === 1 ? '' : 's'}).</Notice>
          </>
        );
      })()}
      <Text style={styles.sectionLabel}>SELECT PAYMENT METHOD</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
        {[
          { code: 'UPI', label: 'UPI (GPay / PhonePe)' },
          { code: 'CREDIT_CARD', label: 'Credit Card' },
          { code: 'DEBIT_CARD', label: 'Debit Card' },
          { code: 'NET_BANKING', label: 'Net Banking' },
          { code: 'PAY_AT_HOTEL', label: 'Pay at Hotel' },
        ].map((pm) => {
          const active = paymentMethod === pm.code;
          return (
            <Pressable
              key={pm.code}
              onPress={() => setPaymentMethod(pm.code)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>{pm.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Button
        title={
          busy
            ? 'Processing booking…'
            : paymentMethod === 'PAY_AT_HOTEL'
            ? 'Confirm Pay-at-Hotel Booking'
            : 'Pay & Confirm Booking'
        }
        onPress={createBooking}
        busy={busy}
      />
    </>}
    {confirmed?.booking && <Card>
      <Text style={styles.sectionLabel}>BOOKING CONFIRMED</Text>
      <Text style={styles.hotelName}>Reference {confirmed.booking.bookingNumber || confirmed.booking._id}</Text>
      <Text style={styles.bodyText}>{stayDates}</Text>
      <Text style={styles.price}>Total {money(confirmed.booking.totalAmount)}</Text>
      <Text style={styles.muted}>Payment status: {confirmed.booking.paymentStatus || 'UNPAID'}</Text>
      {String(confirmed.booking.paymentStatus || 'UNPAID').toUpperCase() !== 'PAID' && (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.sectionLabel}>CHOOSE PAYMENT METHOD</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
            {[
              { code: 'UPI', label: 'UPI' },
              { code: 'CREDIT_CARD', label: 'Credit Card' },
              { code: 'DEBIT_CARD', label: 'Debit Card' },
              { code: 'NET_BANKING', label: 'Net Banking' },
              { code: 'PAY_AT_HOTEL', label: 'Pay at Hotel' },
            ].map((pm) => {
              const active = paymentMethod === pm.code;
              return (
                <Pressable
                  key={pm.code}
                  onPress={() => setPaymentMethod(pm.code)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>{pm.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Button
            title={
              busy
                ? 'Processing…'
                : paymentMethod === 'PAY_AT_HOTEL'
                ? paymentSubmitted ? 'Pay at Hotel Selected' : 'Confirm Pay at Hotel'
                : `Pay ${money(confirmed.booking.totalAmount)} via ${paymentMethod.replaceAll('_', ' ')}`
            }
            secondary={paymentMethod === 'PAY_AT_HOTEL'}
            onPress={submitBookingPayment}
            busy={busy}
          />
        </View>
      )}
    </Card>}
    {message ? <Notice>{message}</Notice> : null}
    <Modal visible={Boolean(tableVenue)} animationType="slide" transparent onRequestClose={() => setTableVenue(null)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Title eyebrow="Culinary Concierge" subtitle={tableVenue?.location || recordName(hotel)}>
              {tableVenue?.title || 'Reserve a Table'}
            </Title>
            {tableError ? <Notice tone="error">{tableError}</Notice> : null}
            {tableResult ? (
              <>
                <Notice>
                  Table request {tableResult.reservationNumber} submitted (Pending confirmation). Updates will appear in your Profile Notifications.
                </Notice>
                <Button title="Done" onPress={() => setTableVenue(null)} />
              </>
            ) : (
              <>
                <Text style={styles.sectionLabel}>DINING SECTION</Text>
                <View style={styles.amenityRow}>
                  {[
                    { key: 'DINING', label: 'Dining' },
                    { key: 'HIGH_TEA', label: 'High Tea' },
                    { key: 'POOLSIDE_DINING', label: 'Poolside Dining' },
                  ].map((sec) => (
                    <Pressable
                      key={sec.key}
                      onPress={() => setTableForm({ ...tableForm, section: sec.key })}
                      style={[styles.filterChip, tableForm.section === sec.key && styles.filterChipActive]}
                    >
                      <Text style={[styles.filterLabel, tableForm.section === sec.key && styles.filterLabelActive]}>{sec.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={{ height: 10 }} />
                <DateField
                  label="Date"
                  value={tableForm.reservationDate}
                  minDate={nextDate(0)}
                  onChange={(v) => setTableForm({ ...tableForm, reservationDate: v })}
                />
                <Text style={styles.sectionLabel}>PREFERRED TIME SLOT</Text>
                <View style={styles.amenityRow}>
                  {['12:30 PM (Lunch)', '04:30 PM (High Tea)', '07:00 PM (Early Dinner)', '08:30 PM (Prime Dinner)'].map((slot) => (
                    <Pressable key={slot} onPress={() => setTableForm({ ...tableForm, timeSlot: slot })} style={[styles.filterChip, tableForm.timeSlot === slot && styles.filterChipActive]}>
                      <Text style={[styles.filterLabel, tableForm.timeSlot === slot && styles.filterLabelActive]}>{slot}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={{ height: 10 }} />
                <Field label="Number of Guests" value={tableForm.partySize} onChangeText={(v) => setTableForm({ ...tableForm, partySize: v })} keyboardType="number-pad" />
                <Field label="Guest Name *" value={tableForm.guestName} onChangeText={(v) => setTableForm({ ...tableForm, guestName: v })} />
                <Field label="Mobile (10 digits) *" value={tableForm.guestPhone} onChangeText={(v) => setTableForm({ ...tableForm, guestPhone: v })} keyboardType="phone-pad" />
                <Field label="Email" value={tableForm.guestEmail} onChangeText={(v) => setTableForm({ ...tableForm, guestEmail: v })} autoCapitalize="none" keyboardType="email-address" />
                <Field label="Special Requests" value={tableForm.specialRequests} onChangeText={(v) => setTableForm({ ...tableForm, specialRequests: v })} multiline />
                <Button title={busy ? 'Submitting…' : 'Confirm Table Request'} onPress={submitTableReservation} busy={busy} />
                <Button title="Cancel" secondary onPress={() => setTableVenue(null)} />
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  </CustomerShell>;
}

const bookingGroups = ['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED'];

export function BookingsScreen({ navigation }) {
  const { liveEventCount } = useAuth();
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
  useEffect(() => { load(); }, [liveEventCount]);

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
    {busy && !bookings.length && <Notice>Loading your reservations…</Notice>}
    {!visible.length && !busy && <Notice>No {activeGroup.toLowerCase()} bookings found.</Notice>}
    {visible.map((booking, index) => <Pressable key={booking._id} onPress={() => navigation.navigate('BookingDetail', { bookingId: booking._id })}>
      <Card style={styles.bookingCard}>
        <HotelImage uri={getPropertyImage(booking.property || booking, index)} style={styles.bookingImage} fallback="AURELIA PALACES" />
        <View style={styles.bookingInfo}>
          <Text style={styles.sectionLabel}>{booking.bookingNumber || 'RESERVATION'}{Array.isArray(booking.roomNumbers) && booking.roomNumbers.length ? ` · ROOM ${booking.roomNumbers.join(', ')}` : ''}</Text>
          <Text style={styles.hotelName}>{booking.property?.name || booking.hotelName || 'Hotel stay'}</Text>
          <Text style={styles.muted}>{[booking.property?.city, booking.property?.state].filter(Boolean).join(', ') || 'India'}</Text>
          <Text style={styles.dateText}>{formatDate(booking.checkIn)}  —  {formatDate(booking.checkOut)}</Text>
          <View style={styles.rowBetween}><Text style={styles.statusPill}>{String(booking.bookingStatus || booking.status || 'CONFIRMED').replaceAll('_', ' ')}</Text><Text style={styles.price}>{money(booking.totalAmount)}</Text></View>
          <Text style={styles.muted}>Payment · {booking.paymentStatus || 'Not available'}</Text>
          <Text style={styles.linkText}>Booking details</Text>
        </View>
      </Card>
    </Pressable>)}
    <Button title={busy ? 'Refreshing…' : 'Refresh bookings'} secondary onPress={load} busy={busy} />
  </Page>;
}

export function BookingDetailScreen({ navigation, route }) {
  const { bookingId } = route.params;
  const { liveEventCount } = useAuth();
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
  useEffect(() => { load(); }, [bookingId, liveEventCount]);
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

  return <CustomerShell navigation={navigation} activeKey="upcoming" title={booking?.bookingNumber || 'Booking Details'} subtitle="Reservation summary & actions" showBack>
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
      {(data?.rooms || data?.bookingRooms || []).map((room, index) => <Card key={room._id || index}><Text style={styles.hotelName}>{room.category?.name || room.room?.category?.name || 'Room'}{room.room?.roomNumber ? ` · Room ${room.room.roomNumber}` : ''}</Text><Text style={styles.muted}>{room.mealPlan || 'ROOM_ONLY'}</Text></Card>)}
      <Card><Text style={styles.sectionLabel}>GUEST</Text><Text style={styles.bodyText}>{data?.guest?.name || booking.guest?.name || 'Guest details are available at the hotel.'}</Text></Card>
      <Button title="View payment details" secondary onPress={showPayments} />
      <Button title="View invoice" secondary onPress={showInvoice} />
      {!['CANCELLED', 'CHECKED_OUT', 'COMPLETED'].includes(String(booking.bookingStatus || '').toUpperCase()) && <Button title="Cancel booking" onPress={cancel} />}
      {payments ? <Notice>Payment details loaded from the customer booking endpoint.</Notice> : null}
    </>}
  </CustomerShell>;
}

export function ProfileScreen({ navigation, route }) {
  const { session, liveEventCount, refreshUnreadCount } = useAuth();
  const [activeSection, setActiveSection] = useState(route?.params?.section || 'overview');
  const [profile, setProfile] = useState({ name: session?.user?.name || '', phone: session?.user?.phone || '' });
  const [notifications, setNotifications] = useState([]);
  const [tableReservations, setTableReservations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [myReviews, setMyReviews] = useState([]);
  const [reviewForm, setReviewForm] = useState({ propertyId: '', rating: 5, title: '', comment: '' });
  const [pwEmailSent, setPwEmailSent] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadCustomerUpdates() {
    try {
      const [notifRes, tableRes, bookingsRes, hotelsRes] = await Promise.all([
        hotelApi.notifications({ limit: 50 }).catch(() => ({ notifications: [] })),
        hotelApi.tableReservations({ limit: 50 }).catch(() => ({ reservations: [] })),
        hotelApi.myBookings({ page: 1, limit: 50 }).catch(() => ({ bookings: [] })),
        hotelApi.hotels({ limit: 20 }).catch(() => ({ hotels: [] })),
      ]);
      const loadedBookings = bookingsRes?.bookings || [];
      const loadedHotels = hotelsRes?.hotels || [];
      setNotifications(notifRes?.notifications || []);
      setTableReservations(tableRes?.reservations || []);
      setBookings(loadedBookings);
      setHotels(loadedHotels);
      if (!reviewForm.propertyId && loadedHotels[0]) {
        setReviewForm((prev) => ({ ...prev, propertyId: recordId(loadedHotels[0]) }));
      }
      refreshUnreadCount?.();

      if (loadedBookings.length) {
        const payResponses = await Promise.all(
          loadedBookings.slice(0, 20).map((b) =>
            hotelApi.payments(b._id)
              .then((res) => (res?.payments || []).map((p) => ({
                ...p,
                bookingNumber: b.bookingNumber,
                hotelName: b.property?.name || b.hotelName || 'Hotel',
              })))
              .catch(() => [])
          )
        );
        setPayments(payResponses.flat());
      } else {
        setPayments([]);
      }
    } catch {
      // Ignore transient refresh errors
    }
  }

  useEffect(() => {
    let active = true;
    hotelApi.profile().then((result) => {
      const user = result.user || result;
      if (active) setProfile({ name: user.name || '', phone: user.phone || '' });
    }).catch((e) => { if (active) setError(getErrorMessage(e)); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (route?.params?.section) {
      setError('');
      setMessage('');
      setActiveSection(route.params.section);
    }
  }, [route?.params?.section]);

  useEffect(() => {
    loadCustomerUpdates();
  }, [liveEventCount]);

  async function markRead(id) {
    try {
      await hotelApi.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      refreshUnreadCount?.();
    } catch {
      // Ignore
    }
  }

  async function markAllRead() {
    try {
      await hotelApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      refreshUnreadCount?.();
    } catch {
      // Ignore
    }
  }

  async function cancelTable(id) {
    setBusy(true);
    try {
      await hotelApi.cancelTableReservation(id, 'Cancelled from mobile profile');
      await loadCustomerUpdates();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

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

  async function requestPasswordReset() {
    const email = session?.user?.email;
    if (!email) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await authApi.forgotPassword(email);
      setPwEmailSent(true);
      setMessage(`Password reset instructions sent to ${email}.`);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function submitReview() {
    if (!reviewForm.title.trim() || !reviewForm.comment.trim()) {
      setError('Enter a review headline and description.');
      return;
    }
    setError('');
    const matchedHotel = hotels.find((h) => String(recordId(h)) === String(reviewForm.propertyId));
    setMyReviews((prev) => [
      {
        id: `rev-${Date.now()}`,
        hotelName: recordName(matchedHotel),
        rating: reviewForm.rating,
        title: reviewForm.title.trim(),
        comment: reviewForm.comment.trim(),
        date: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setReviewForm((prev) => ({ ...prev, title: '', comment: '' }));
    setMessage('Your stay review has been added.');
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const upcomingBookings = bookings.filter((b) =>
    !['CANCELLED', 'CHECKED_OUT', 'COMPLETED'].includes(String(b.bookingStatus || b.status || '').toUpperCase())
  );
  const pastBookings = bookings.filter((b) =>
    ['CHECKED_OUT', 'COMPLETED'].includes(String(b.bookingStatus || b.status || '').toUpperCase())
  );
  const cancelledBookings = bookings.filter(
    (b) => String(b.bookingStatus || b.status || '').toUpperCase() === 'CANCELLED'
  );

  const renderBookingCards = (list, emptyLabel) => {
    if (!list.length) {
      return (
        <>
          <Notice>{emptyLabel}</Notice>
          <Button title="Explore Properties" compact secondary onPress={() => navigation.navigate('Explore')} />
        </>
      );
    }
    return list.map((booking, index) => (
      <Pressable key={booking._id} onPress={() => navigation.navigate('BookingDetail', { bookingId: booking._id })}>
        <Card style={styles.bookingCard}>
          <HotelImage uri={getPropertyImage(booking.property || booking, index)} style={styles.bookingImage} fallback="AURELIA PALACES" />
          <View style={styles.bookingInfo}>
            <Text style={styles.sectionLabel}>
              {booking.bookingNumber || 'RESERVATION'}
              {Array.isArray(booking.roomNumbers) && booking.roomNumbers.length ? ` · ROOM ${booking.roomNumbers.join(', ')}` : ''}
            </Text>
            <Text style={styles.hotelName}>{booking.property?.name || booking.hotelName || 'Hotel stay'}</Text>
            <Text style={styles.dateText}>{formatDate(booking.checkIn)} — {formatDate(booking.checkOut)}</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.statusPill}>{String(booking.bookingStatus || booking.status || 'CONFIRMED').replaceAll('_', ' ')}</Text>
              <Text style={styles.price}>{money(booking.totalAmount)}</Text>
            </View>
            <Text style={styles.muted}>Payment · {booking.paymentStatus || 'Pending'}</Text>
            <Text style={styles.linkText}>View details &amp; invoice</Text>
          </View>
        </Card>
      </Pressable>
    ));
  };

  const SECTION_TITLES = {
    overview: 'Overview',
    notifications: 'Notifications',
    tables: 'Dining Tables',
    profile: 'My Profile',
    upcoming: 'Upcoming Bookings',
    past: 'Past Bookings',
    cancelled: 'Cancelled Bookings',
    payments: 'Payment History',
    reviews: 'My Reviews',
    password: 'Change Password',
  };

  return (
    <CustomerShell
      navigation={navigation}
      activeKey={activeSection}
      title={SECTION_TITLES[activeSection] || 'Guest Circle'}
      subtitle={profile.name || session?.user?.name || 'Guest'}
    >
      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice>{message}</Notice> : null}

      {activeSection === 'overview' && (
        <>
          <Title eyebrow="Guest Circle" subtitle={session?.user?.email}>
            Welcome back, {profile.name || session?.user?.name || 'Guest'}
          </Title>
          <View style={styles.overviewGrid}>
            <Pressable style={styles.overviewStatCard} onPress={() => setActiveSection('upcoming')}>
              <Text style={styles.overviewStatValue}>{upcomingBookings.length}</Text>
              <Text style={styles.overviewStatLabel}>Upcoming Stays</Text>
            </Pressable>
            <Pressable style={styles.overviewStatCard} onPress={() => setActiveSection('past')}>
              <Text style={styles.overviewStatValue}>{pastBookings.length}</Text>
              <Text style={styles.overviewStatLabel}>Past Stays</Text>
            </Pressable>
            <Pressable style={styles.overviewStatCard} onPress={() => setActiveSection('notifications')}>
              <Text style={styles.overviewStatValue}>{unreadCount}</Text>
              <Text style={styles.overviewStatLabel}>Unread Alerts</Text>
            </Pressable>
            <Pressable style={styles.overviewStatCard} onPress={() => setActiveSection('payments')}>
              <Text style={styles.overviewStatValue}>{payments.length}</Text>
              <Text style={styles.overviewStatLabel}>Payments</Text>
            </Pressable>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Reservation</Text>
          </View>
          {upcomingBookings.length > 0
            ? renderBookingCards(upcomingBookings.slice(0, 1), '')
            : renderBookingCards(bookings.slice(0, 1), 'No reservations yet. Plan your stay from Home or Explore.')}
        </>
      )}

      {activeSection === 'notifications' && (
        <>
          <View style={styles.rowBetween}>
            <Title eyebrow="Live Alerts" subtitle="Real-time updates from bookings & dining.">Notifications</Title>
            {unreadCount > 0 && <Button title="Mark all read" compact secondary onPress={markAllRead} />}
          </View>
          {!notifications.length && <Notice>No live notifications yet.</Notice>}
          {notifications.map((n) => (
            <Pressable key={n._id} onPress={() => !n.isRead && markRead(n._id)}>
              <Card style={!n.isRead ? styles.unreadCard : undefined}>
                <View style={styles.rowBetween}>
                  <Text style={styles.eyebrow}>{String(n.eventType || 'UPDATE').replaceAll('_', ' ')}</Text>
                  {!n.isRead && <Text style={styles.statusPill}>NEW</Text>}
                </View>
                <Text style={styles.hotelName}>{n.title}</Text>
                <Text style={styles.bodyText}>{n.message}</Text>
                <Text style={styles.muted}>{formatDate(n.createdAt)}</Text>
              </Card>
            </Pressable>
          ))}
        </>
      )}

      {activeSection === 'tables' && (
        <>
          <View style={styles.rowBetween}>
            <Title eyebrow="Culinary" subtitle="Table reservation requests & approvals.">Dining Tables</Title>
            <Button title="Room Service" compact secondary onPress={() => navigation.navigate('RoomService')} />
          </View>
          {!tableReservations.length && <Notice>No table reservations yet. Reserve from any hotel Dining section.</Notice>}
          {tableReservations.map((r) => {
            const st = String(r.status || 'PENDING').toUpperCase();
            return (
              <Card key={r._id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionLabel}>
                    {r.reservationNumber} · {(r.section || 'DINING').replaceAll('_', ' ')}
                    {r.tableNumber ? ` · Table ${r.tableNumber}` : ''}
                  </Text>
                  <Text style={styles.statusPill}>{st}</Text>
                </View>
                <Text style={styles.hotelName}>{r.venueTitle}</Text>
                <Text style={styles.bodyText}>{r.reservationDate} · {r.timeSlot} · {r.partySize} Guest(s)</Text>
                {!!r.adminNote && <Text style={styles.muted}>Note: {r.adminNote}</Text>}
                {!['CANCELLED', 'COMPLETED'].includes(st) && <Button title="Cancel table" compact secondary onPress={() => cancelTable(r._id)} />}
              </Card>
            );
          })}
        </>
      )}

      {activeSection === 'profile' && (
        <>
          <Title eyebrow="Your Details" subtitle={session?.user?.email}>My Profile</Title>
          <Card>
            <Field label="Full Name" value={profile.name} onChangeText={(value) => setProfile({ ...profile, name: value })} />
            <Field label="Mobile Number" value={profile.phone} onChangeText={(value) => setProfile({ ...profile, phone: value })} keyboardType="phone-pad" />
            <Button title="Save profile" onPress={save} busy={busy} />
          </Card>
        </>
      )}

      {activeSection === 'upcoming' && (
        <>
          <Title eyebrow="Reservations" subtitle="Confirmed, pending and in-house stays.">Upcoming Bookings</Title>
          {renderBookingCards(upcomingBookings, 'No upcoming reservations found.')}
        </>
      )}

      {activeSection === 'past' && (
        <>
          <Title eyebrow="Stay History" subtitle="Checked-out and completed stays.">Past Bookings</Title>
          {renderBookingCards(pastBookings, 'No completed stays recorded yet.')}
        </>
      )}

      {activeSection === 'cancelled' && (
        <>
          <Title eyebrow="Cancellations" subtitle="Cancelled stays & refund statuses.">Cancelled Bookings</Title>
          {renderBookingCards(cancelledBookings, 'No cancelled bookings.')}
        </>
      )}

      {activeSection === 'payments' && (
        <>
          <Title eyebrow="Billing Ledger" subtitle="Payments, methods and refunds across your bookings.">Payment History</Title>
          {!payments.length && <Notice>No payment transactions found.</Notice>}
          {payments.map((p) => (
            <Card key={p._id}>
              <View style={styles.rowBetween}>
                <Text style={styles.hotelName}>{money(p.amount)}</Text>
                <Text style={styles.statusPill}>{p.status || 'SUCCESS'}</Text>
              </View>
              <Text style={styles.bodyText}>{p.bookingNumber || p.bookingId} · {p.hotelName || 'Hotel'}</Text>
              <Text style={styles.muted}>{p.method || 'UPI'} · {formatDate(p.paidAt || p.createdAt)}{p.notes ? ` · ${p.notes}` : ''}</Text>
            </Card>
          ))}
        </>
      )}

      {activeSection === 'reviews' && (
        <>
          <Title eyebrow="Guest Circle Feedback" subtitle="Share feedback on your stay.">My Reviews</Title>
          <Card>
            {hotels.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>PROPERTY</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
                  {hotels.map((h) => {
                    const hId = recordId(h);
                    const active = String(reviewForm.propertyId) === String(hId);
                    return (
                      <Pressable
                        key={hId}
                        onPress={() => setReviewForm({ ...reviewForm, propertyId: hId })}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                      >
                        <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>{recordName(h)}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            )}
            <Text style={styles.sectionLabel}>RATING</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
              {[5, 4, 3, 2, 1].map((n) => {
                const active = reviewForm.rating === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setReviewForm({ ...reviewForm, rating: n })}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>{n} ★</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Field label="Headline" value={reviewForm.title} onChangeText={(v) => setReviewForm({ ...reviewForm, title: v })} placeholder="Headline of your stay" />
            <Field label="Review" value={reviewForm.comment} onChangeText={(v) => setReviewForm({ ...reviewForm, comment: v })} placeholder="Share your experience..." multiline />
            <Button title="Publish Review" compact onPress={submitReview} />
          </Card>
          {myReviews.map((rev) => (
            <Card key={rev.id}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionLabel}>{rev.hotelName}</Text>
                <Text style={styles.rating}>★ {rev.rating}/5</Text>
              </View>
              <Text style={styles.hotelName}>{rev.title}</Text>
              <Text style={styles.bodyText}>{rev.comment}</Text>
              <Text style={styles.muted}>{rev.date}</Text>
            </Card>
          ))}
        </>
      )}

      {activeSection === 'password' && (
        <>
          <Title eyebrow="Account Security" subtitle={session?.user?.email}>Change Password</Title>
          <Card>
            <Text style={styles.bodyText}>
              Request a password reset token for your verified account email and set a new password securely.
            </Text>
            <Button
              title={pwEmailSent ? 'Resend Reset Instructions' : 'Send Password Reset Instructions'}
              busy={busy}
              onPress={requestPasswordReset}
            />
            <Button
              title="Enter Reset Token & New Password"
              secondary
              onPress={() => navigation.navigate('PasswordTools', { mode: 'reset' })}
            />
          </Card>
        </>
      )}
    </CustomerShell>
  );
}

const styles = StyleSheet.create({
  homeBrand: { alignItems: 'center', paddingBottom: 14 },
  brandName: { color: colors.wine, fontFamily: typography.display, fontSize: 25, fontWeight: '600' },
  brandCaption: { color: colors.brass, fontFamily: typography.sans, fontSize: 8, fontWeight: '700', letterSpacing: 2.3, marginTop: -1 },
  homeHero: { height: 258, overflow: 'hidden', borderRadius: radius.md, justifyContent: 'flex-end', marginBottom: 14 },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(25, 16, 14, 0.34)' },
  heroCopy: { padding: 20 },
  eyebrow: { color: colors.brass, fontFamily: typography.sans, fontSize: 9, fontWeight: '700', letterSpacing: 1.6 },
  homeTitle: { color: colors.white, fontFamily: typography.heading, fontSize: 30, fontWeight: '500', lineHeight: 36, marginTop: 5 },
  heroSubtitle: { color: colors.white, fontFamily: typography.sans, fontSize: 12, marginTop: 5 },
  searchPanel: { padding: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, marginBottom: 24 },
  searchHeading: { color: colors.ink, fontFamily: typography.display, fontSize: 21, fontWeight: '600', marginBottom: 10 },
  guestControl: { flexDirection: 'row', gap: 10 },
  guestLabel: { display: 'none' },
  hotelCard: { padding: 0, overflow: 'hidden', borderRadius: radius.md },
  hotelImage: { width: '100%', height: 188 },
  hotelInfo: { padding: 14 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hotelName: { color: colors.ink, fontFamily: typography.display, fontSize: 21, fontWeight: '600', flexShrink: 1, marginBottom: 3 },
  rating: { color: colors.wine, fontFamily: typography.sans, fontSize: 11, fontWeight: '700' },
  muted: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, lineHeight: 18, marginTop: 3 },
  description: { color: colors.ink, fontFamily: typography.sans, fontSize: 12, lineHeight: 18, marginTop: 8 },
  linkText: { color: colors.wine, fontFamily: typography.sans, fontWeight: '700', marginTop: 9, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8 },
  amenityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  amenity: { color: colors.wine, backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 9, overflow: 'hidden', fontFamily: typography.sans, fontSize: 10 },
  rowFields: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1 },
  sectionHeader: { marginTop: 10, marginBottom: 12 },
  sectionTitle: { color: colors.ink, fontFamily: typography.display, fontSize: 24, fontWeight: '600' },
  experienceRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  experienceCard: { flex: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1 },
  experienceImage: { height: 112, width: '100%' },
  experienceLabel: { color: colors.ink, fontFamily: typography.display, fontSize: 15, fontWeight: '600', padding: 10 },
  exploreSearch: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.white, marginBottom: 12 },
  exploreSearchField: { flex: 1 },
  filterScroll: { flexGrow: 0, flexShrink: 0, marginBottom: 4 },
  filterRow: { gap: 7, paddingBottom: 12, alignItems: 'center' },
  filterChip: { borderColor: colors.line, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 8, backgroundColor: colors.white, alignSelf: 'flex-start' },
  filterChipActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  filterLabel: { color: colors.muted, fontFamily: typography.sans, fontSize: 11, fontWeight: '600' },
  filterLabelActive: { color: colors.white },
  galleryWrap: { position: 'relative', marginBottom: 18 },
  detailImage: { width: 520, maxWidth: '100%', height: 250, borderRadius: radius.md, marginRight: 8 },
  galleryLabel: { position: 'absolute', left: 12, bottom: 12, backgroundColor: 'rgba(31, 22, 18, 0.7)', borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 10 },
  galleryLabelText: { color: colors.white, fontFamily: typography.sans, fontWeight: '700', fontSize: 9, letterSpacing: 1.2 },
  sectionLabel: { color: colors.wine, fontFamily: typography.sans, fontWeight: '700', letterSpacing: 1.2, fontSize: 9, marginBottom: 6 },
  bodyText: { color: colors.ink, fontFamily: typography.sans, fontSize: 13, lineHeight: 20, marginTop: 3 },
  serviceList: { gap: 2 },
  serviceCard: { padding: 0, overflow: 'hidden' },
  serviceImage: { width: '100%', height: 126, marginBottom: 11 },
  roomCard: { padding: 0, overflow: 'hidden' },
  roomImage: { width: '100%', height: 150 },
  roomInfo: { padding: 13 },
  selectedCard: { borderColor: colors.wine, borderWidth: 2 },
  price: { color: colors.wine, fontFamily: typography.sans, fontSize: 14, fontWeight: '700', marginTop: 7 },
  segmentRow: { flexDirection: 'row', gap: 5, marginBottom: 16 },
  segment: { flex: 1, minHeight: 38, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3, backgroundColor: colors.sand },
  segmentActive: { backgroundColor: colors.wine },
  segmentText: { color: colors.muted, fontFamily: typography.sans, fontSize: 10, fontWeight: '700' },
  segmentTextActive: { color: colors.white },
  bookingCard: { padding: 0, overflow: 'hidden' },
  bookingImage: { width: '100%', height: 145 },
  bookingInfo: { padding: 14 },
  dateText: { color: colors.ink, fontFamily: typography.sans, fontSize: 12, marginTop: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 3 },
  statusPill: { color: colors.green, fontFamily: typography.sans, fontWeight: '700', fontSize: 9, textTransform: 'uppercase', backgroundColor: '#E8F0EB', overflow: 'hidden', borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 8 },
  status: { color: colors.green, fontFamily: typography.sans, fontWeight: '700', fontSize: 10, marginTop: 10 },
  profileHero: { alignItems: 'center', backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line, marginHorizontal: -space.md, marginTop: -space.md, paddingHorizontal: 20, paddingTop: 27, paddingBottom: 22, marginBottom: 22 },
  profileMonogram: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.wine, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  profileInitial: { color: colors.brass, fontFamily: typography.display, fontSize: 34 },
  profileName: { color: colors.ink, fontFamily: typography.display, fontSize: 25, fontWeight: '600' },
  profileEmail: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, marginTop: 2 },
  profileCaption: { color: colors.brass, fontFamily: typography.sans, fontWeight: '700', fontSize: 9, letterSpacing: 1.5, marginTop: 10 },
  accountMenu: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 13, marginBottom: 10 },
  accountRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', borderBottomColor: colors.line, borderBottomWidth: 1, gap: 12 },
  accountCopy: { flex: 1 },
  accountTitle: { color: colors.ink, fontFamily: typography.sans, fontSize: 12, fontWeight: '700' },
  accountHint: { color: colors.muted, fontFamily: typography.sans, fontSize: 10, marginTop: 3 },
  accountChevron: { color: colors.brass, fontSize: 23 },
  unavailableNote: { color: colors.muted, fontFamily: typography.sans, fontSize: 10, lineHeight: 16, marginBottom: 16 },
  unreadCard: { borderColor: colors.brass, backgroundColor: '#FDF9F0' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(22,18,15,0.55)', justifyContent: 'flex-end', alignItems: 'center' },
  modalSheet: { width: '100%', maxWidth: 560, maxHeight: '88%', backgroundColor: colors.paper, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: colors.line },
  overviewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  overviewStatCard: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 14,
  },
  overviewStatValue: { color: colors.wine, fontFamily: typography.display, fontSize: 28, fontWeight: '600' },
  overviewStatLabel: { color: colors.muted, fontFamily: typography.sans, fontSize: 12, marginTop: 3 },
});