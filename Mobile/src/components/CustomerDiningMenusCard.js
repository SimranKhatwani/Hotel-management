import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BedDouble, ChefHat, Utensils } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { hotelApi } from '../services/hotelApi';
import { getErrorMessage } from '../services/apiClient';
import { hotelImages } from '../assets/hotelImages';
import { colors, radius, typography } from '../theme';
import { Button, Card, HotelImage, Notice } from './ui';

const MENU_SECTIONS = [
  { key: 'DINING', label: 'Dining' },
  { key: 'HIGH_TEA', label: 'High Tea' },
  { key: 'POOLSIDE_DINING', label: 'Poolside Dining' },
];

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export default function CustomerDiningMenusCard({
  propertyId,
  onReserveSection,
  onOpenRoomService,
}) {
  const { liveEventCount } = useAuth();
  const [section, setSection] = useState('DINING');
  const [categoryId, setCategoryId] = useState('ALL');
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadMenus = useCallback(async () => {
    if (!propertyId) return;
    setLoading(true);
    setError('');
    try {
      const res = await hotelApi.hotelMenus(propertyId);
      setCategories(res.categories || []);
      setItems(res.items || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    loadMenus();
  }, [loadMenus, liveEventCount]);

  useEffect(() => {
    setCategoryId('ALL');
  }, [section]);

  const sectionCategories = useMemo(
    () => categories.filter((c) => c.section === section),
    [categories, section]
  );

  const sectionItems = useMemo(
    () =>
      items.filter((item) => {
        if (item.section !== section) return false;
        const cat = item.categoryId?._id || item.categoryId;
        return categoryId === 'ALL' || cat === categoryId;
      }),
    [items, section, categoryId]
  );

  const activeLabel = MENU_SECTIONS.find((s) => s.key === section)?.label || 'Dining';

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>PUBLISHED CULINARY MENUS</Text>
          <Text style={styles.heading}>Dining, High Tea &amp; Poolside</Text>
          <Text style={styles.sub}>
            Browse seasonal menus &amp; pricing, and reserve a table for Dining, High Tea, or Poolside Dining.
          </Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
        <View style={styles.pillRow}>
          {MENU_SECTIONS.map((sec) => {
            const active = section === sec.key;
            const count = items.filter((i) => i.section === sec.key).length;
            return (
              <Pressable
                key={sec.key}
                onPress={() => setSection(sec.key)}
                style={[styles.sectionPill, active && styles.sectionPillActive]}
              >
                <Text style={[styles.sectionPillText, active && styles.sectionPillTextActive]}>
                  {sec.label} ({count})
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {sectionCategories.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
          <View style={styles.pillRow}>
            <Pressable
              onPress={() => setCategoryId('ALL')}
              style={[styles.catPill, categoryId === 'ALL' && styles.catPillActive]}
            >
              <Text style={[styles.catPillText, categoryId === 'ALL' && styles.catPillTextActive]}>
                All
              </Text>
            </Pressable>
            {sectionCategories.map((cat) => {
              const active = categoryId === cat._id;
              return (
                <Pressable
                  key={cat._id}
                  onPress={() => setCategoryId(cat._id)}
                  style={[styles.catPill, active && styles.catPillActive]}
                >
                  <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}

      {error ? <Notice tone="error">{error}</Notice> : null}
      {loading && !sectionItems.length ? <Notice>Loading {activeLabel} menu…</Notice> : null}
      {!loading && !sectionItems.length && (
        <Notice>No published dishes currently listed under {activeLabel}.</Notice>
      )}

      {sectionItems.map((dish) => {
        const servings = (dish.servingOptions || []).filter((s) => s.isAvailable !== false);
        const addons = (dish.customizationGroups || [])
          .flatMap((g) => g.options || [])
          .filter((o) => o.isAvailable !== false);
        return (
          <Card key={dish._id} style={styles.dishCard}>
            {!!dish.imageUrl && (
              <HotelImage
                uri={dish.imageUrl || hotelImages.dining}
                style={styles.dishImage}
                fallback={dish.name}
              />
            )}
            <View style={styles.dishBody}>
              <View style={styles.badgeRow}>
                <Text style={styles.foodBadge}>{String(dish.foodType || 'VEG').replaceAll('_', ' ')}</Text>
                {dish.isChefSpecial && (
                  <View style={styles.specialBadge}>
                    <ChefHat size={11} color={colors.white} />
                    <Text style={styles.specialBadgeText}>CHEF&apos;S SPECIAL</Text>
                  </View>
                )}
                {dish.isRecommended && (
                  <Text style={styles.recBadge}>RECOMMENDED</Text>
                )}
              </View>
              <Text style={styles.dishName}>{dish.name}</Text>
              {!!(dish.shortDescription || dish.description) && (
                <Text style={styles.dishDesc}>{dish.shortDescription || dish.description}</Text>
              )}
              <View style={styles.servingsWrap}>
                {servings.map((opt) => (
                  <View key={opt._id || opt.name} style={styles.servingChip}>
                    <Text style={styles.servingText}>
                      {opt.name}: <Text style={styles.servingPrice}>{money(opt.price)}</Text>
                    </Text>
                  </View>
                ))}
              </View>
              {addons.length > 0 && (
                <Text style={styles.addonsLine}>
                  Add-ons:{' '}
                  {addons
                    .slice(0, 3)
                    .map((a) =>
                      Number(a.additionalPrice || 0) > 0
                        ? `${a.name} (+${money(a.additionalPrice)})`
                        : a.name
                    )
                    .join(' · ')}
                </Text>
              )}
              {(dish.cuisineType || dish.allergens?.length) ? (
                <Text style={styles.metaLine}>
                  {[
                    dish.cuisineType,
                    dish.allergens?.length ? `Allergens: ${dish.allergens.join(', ')}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
            </View>
          </Card>
        );
      })}

      <View style={styles.ctaRow}>
        <View style={{ flex: 1 }}>
          <Button
            title={`Reserve ${activeLabel} Table`}
            compact
            onPress={() => onReserveSection?.(section)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 18, marginBottom: 14 },
  headerRow: { marginBottom: 10 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.4, color: colors.brass },
  heading: { fontFamily: typography.display, fontSize: 22, color: colors.ink, marginTop: 2 },
  sub: { fontSize: 12, color: colors.muted, lineHeight: 18, marginTop: 4 },
  pillScroll: { marginBottom: 10 },
  pillRow: { flexDirection: 'row', gap: 8 },
  sectionPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  sectionPillActive: { backgroundColor: colors.wine, borderColor: colors.wine },
  sectionPillText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  sectionPillTextActive: { color: colors.white },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  catPillActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  catPillText: { fontSize: 11, fontWeight: '600', color: colors.muted },
  catPillTextActive: { color: colors.white },
  dishCard: { padding: 0, overflow: 'hidden', marginBottom: 10 },
  dishImage: { width: '100%', height: 150 },
  dishBody: { padding: 14 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6, alignItems: 'center' },
  foodBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.wine,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  specialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.wine,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  specialBadgeText: { fontSize: 9, fontWeight: '700', color: colors.white },
  recBadge: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.brass,
    borderWidth: 1,
    borderColor: colors.brass,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  dishName: { fontFamily: typography.display, fontSize: 18, color: colors.ink },
  dishDesc: { fontSize: 12, color: colors.muted, marginTop: 4, lineHeight: 17 },
  servingsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  servingChip: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  servingText: { fontSize: 11, color: colors.muted },
  servingPrice: { fontWeight: '700', color: colors.wine },
  addonsLine: { fontSize: 11, color: colors.brass, marginTop: 8 },
  metaLine: { fontSize: 11, color: colors.muted, marginTop: 4 },
  ctaRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
});
