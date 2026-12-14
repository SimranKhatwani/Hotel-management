import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChefHat, Clock, Sparkles, Utensils } from 'lucide-react';
import SafeImage from './SafeImage';
import TableReservationModal from './TableReservationModal';
import { publicApi, websiteImageUrl } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';

const MENU_SECTIONS = [
  { value: 'DINING', label: 'Dining', subtitle: 'Courtyard & Royal Dining Room' },
  { value: 'HIGH_TEA', label: 'High Tea', subtitle: 'Afternoon Verandah & Salon Service' },
  { value: 'POOLSIDE_DINING', label: 'Poolside Dining', subtitle: 'Sunset Terrace & Poolside Cabanas' },
];

const FOOD_TYPE_STYLES = {
  VEGETARIAN: { label: 'Veg', dot: 'bg-emerald-600 border-emerald-600 text-emerald-700' },
  VEGAN: { label: 'Vegan', dot: 'bg-teal-600 border-teal-600 text-teal-700' },
  EGG: { label: 'Egg', dot: 'bg-amber-500 border-amber-500 text-amber-700' },
  NON_VEGETARIAN: { label: 'Non-Veg', dot: 'bg-rose-600 border-rose-600 text-rose-700' },
};

function resolveImage(url) {
  if (!url) return '';
  if (url.startsWith('/public/')) return websiteImageUrl(url);
  return url;
}

export default function PublicMenusShowcase({ hotel }) {
  const [activeSection, setActiveSection] = useState('DINING');
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reserveOpen, setReserveOpen] = useState(false);

  const loadMenus = useCallback(async () => {
    if (!hotel?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await publicApi.getHotelMenus(hotel.id);
      setCategories(res.categories || []);
      setItems(res.items || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load published menus.');
    } finally {
      setLoading(false);
    }
  }, [hotel?.id]);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  useEffect(() => {
    const onSync = (event) => {
      if (!event?.detail?.type || event.detail.type === 'menu') {
        loadMenus();
      }
    };
    window.addEventListener('dining-sync', onSync);
    return () => window.removeEventListener('dining-sync', onSync);
  }, [loadMenus]);

  const sectionCategories = useMemo(
    () => categories.filter((c) => c.section === activeSection),
    [categories, activeSection]
  );

  const sectionItems = useMemo(
    () => items.filter((item) => item.section === activeSection),
    [items, activeSection]
  );

  const groupedByCategory = useMemo(() => {
    const groups = [];
    for (const cat of sectionCategories) {
      const matching = sectionItems.filter(
        (item) => (item.categoryId?._id || item.categoryId) === cat._id
      );
      if (matching.length) {
        groups.push({ category: cat, dishes: matching });
      }
    }
    const uncategorized = sectionItems.filter(
      (item) => !sectionCategories.some((c) => c._id === (item.categoryId?._id || item.categoryId))
    );
    if (uncategorized.length) {
      groups.push({ category: { _id: 'other', name: 'Specialties' }, dishes: uncategorized });
    }
    return groups;
  }, [sectionCategories, sectionItems]);

  const currentMeta = MENU_SECTIONS.find((s) => s.value === activeSection) || MENU_SECTIONS[0];

  return (
    <section className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E6DEC8] pb-6">
        <div className="space-y-2">
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#8A6A33] font-semibold">
            Curated Culinary Repertoire
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1917]">
            Seasonal Menus &amp; Table Reservations
          </h2>
          <p className="text-sm text-[#57534E] max-w-2xl">
            Explore our published menus across Dining, High Tea, and Poolside Dining, view pricing and
            preparations, and reserve a table for your preferred dining section.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setReserveOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Utensils className="w-4 h-4" />
            <span>Reserve {currentMeta.label} Table</span>
          </button>
        </div>
      </div>

      {/* Three Independent Menu Tabs */}
      <div className="flex flex-wrap gap-3">
        {MENU_SECTIONS.map((sec) => {
          const count = items.filter((i) => i.section === sec.value).length;
          const isActive = activeSection === sec.value;
          return (
            <button
              key={sec.value}
              type="button"
              onClick={() => setActiveSection(sec.value)}
              className={`text-left px-5 py-3.5 rounded-xl border transition-all cursor-pointer min-w-[200px] ${
                isActive
                  ? 'bg-[#542B32] text-white border-[#542B32] shadow-md'
                  : 'bg-white text-[#1C1917] border-[#E6DEC8] hover:border-[#C4A46A]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif text-lg font-medium">{sec.label}</span>
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                    isActive ? 'bg-white/20 text-white' : 'bg-[#FAF8F4] text-[#8A6A33]'
                  }`}
                >
                  {count} dishes
                </span>
              </div>
              <div className={`text-[11px] mt-0.5 ${isActive ? 'text-white/80' : 'text-[#57534E]'}`}>
                {sec.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-12 text-center text-sm text-[#57534E]">
          Loading published {currentMeta.label} menu...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error}
        </div>
      ) : !groupedByCategory.length ? (
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-12 text-center space-y-3">
          <p className="text-sm text-[#57534E]">
            No published dishes are currently listed under {currentMeta.label}.
          </p>
          <button
            type="button"
            onClick={() => setReserveOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#542B32] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Reserve a {currentMeta.label} Table
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {groupedByCategory.map(({ category, dishes }) => (
            <div key={category._id} className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E6DEC8] pb-2">
                <div>
                  <h3 className="font-serif text-2xl text-[#1C1917]">{category.name}</h3>
                  {category.description && (
                    <p className="text-xs text-[#57534E] mt-0.5">{category.description}</p>
                  )}
                </div>
                <span className="text-xs font-mono text-[#8A6A33]">{dishes.length} selections</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {dishes.map((dish) => {
                  const foodStyle = FOOD_TYPE_STYLES[dish.foodType] || FOOD_TYPE_STYLES.VEGETARIAN;
                  const availableServings = (dish.servingOptions || []).filter(
                    (o) => o.isAvailable !== false
                  );
                  return (
                    <article
                      key={dish._id}
                      className="rounded-2xl border border-[#E6DEC8] bg-white overflow-hidden shadow-[0_4px_18px_rgba(24,21,18,0.04)] flex flex-col sm:flex-row"
                    >
                      {dish.imageUrl && (
                        <div className="sm:w-44 h-44 sm:h-auto shrink-0 relative bg-[#F5EFE4]">
                          <SafeImage
                            src={resolveImage(dish.imageUrl)}
                            alt={dish.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-white ${foodStyle.dot}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${foodStyle.dot.split(' ')[0]}`} />
                              {foodStyle.label}
                            </span>
                            {dish.isChefSpecial && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#542B32] text-white">
                                <ChefHat className="w-3 h-3" /> Chef&apos;s Special
                              </span>
                            )}
                            {dish.isRecommended && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBF6EB] border border-[#C4A46A] text-[#8A6A33]">
                                <Sparkles className="w-3 h-3" /> Recommended
                              </span>
                            )}
                          </div>

                          <div>
                            <h4 className="font-serif text-xl text-[#1C1917] leading-snug">
                              {dish.name}
                            </h4>
                            <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                              {dish.shortDescription || dish.description}
                            </p>
                          </div>

                          {/* Serving Sizes & Prices */}
                          <div className="flex flex-wrap gap-2 pt-1">
                            {availableServings.map((opt) => (
                              <div
                                key={opt._id || opt.name}
                                className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F4] px-2.5 py-1 text-xs"
                              >
                                <span className="text-[#57534E] mr-1.5">{opt.name}:</span>
                                <span className="font-mono font-semibold text-[#542B32]">
                                  {formatINR(opt.price)}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Add-ons Preview */}
                          {dish.customizationGroups?.length > 0 && (
                            <div className="text-[11px] text-[#8A6A33]">
                              Customizations:{' '}
                              {dish.customizationGroups
                                .flatMap((g) => g.options || [])
                                .filter((o) => o.isAvailable !== false)
                                .slice(0, 4)
                                .map((o) =>
                                  Number(o.additionalPrice || 0) > 0
                                    ? `${o.name} (+${formatINR(o.additionalPrice)})`
                                    : o.name
                                )
                                .join(' · ')}
                            </div>
                          )}
                        </div>

                        <div className="pt-2 border-t border-[#F0ECE1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78716C]">
                          <div className="flex flex-wrap gap-2">
                            {dish.cuisineType && <span>{dish.cuisineType}</span>}
                            {dish.preparationTimeMinutes ? (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {dish.preparationTimeMinutes} min
                              </span>
                            ) : null}
                            {dish.allergens?.length > 0 && (
                              <span>Allergens: {dish.allergens.join(', ')}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <TableReservationModal
        open={reserveOpen}
        onClose={() => setReserveOpen(false)}
        hotel={hotel}
        defaultSection={activeSection}
      />
    </section>
  );
}
