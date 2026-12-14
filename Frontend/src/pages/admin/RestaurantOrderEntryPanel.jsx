import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Minus, Search, Trash2, UtensilsCrossed, CheckCircle2, ShoppingBag } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { adminApi } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';

const SECTIONS = [
  { value: 'DINING', label: 'Dining' },
  { value: 'HIGH_TEA', label: 'High Tea' },
  { value: 'POOLSIDE_DINING', label: 'Poolside Dining' },
];

export default function RestaurantOrderEntryPanel({
  propertyId,
  tables = [],
  reservations = [],
  guests = [],
  onOrderCreated,
  showToast,
}) {
  const [section, setSection] = useState('DINING');
  const [tableId, setTableId] = useState('');
  const [reservationId, setReservationId] = useState('');
  const [guestId, setGuestId] = useState('');
  const [guestName, setGuestName] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loadingMenu, setLoadingMenu] = useState(false);

  const [cart, setCart] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [pickerItem, setPickerItem] = useState(null);
  const [pickerTableId, setPickerTableId] = useState('');
  const [pickerServingId, setPickerServingId] = useState('');
  const [pickerAddonIds, setPickerAddonIds] = useState([]);
  const [pickerQty, setPickerQty] = useState(1);
  const [pickerNotes, setPickerNotes] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoadingMenu(true);
    Promise.all([
      adminApi.getMenuCategories({ propertyId, section, limit: 100 }),
      adminApi.getMenuItems({ propertyId, section, status: 'ACTIVE', limit: 200 }),
    ])
      .then(([catRes, itemRes]) => {
        if (cancelled) return;
        setCategories((catRes.categories || []).filter((c) => c.status === 'ACTIVE' && !c.isArchived));
        setItems(
          (itemRes.items || []).filter(
            (i) => i.status === 'ACTIVE' && i.isAvailable && !i.isArchived && i.isPublished
          )
        );
      })
      .catch((err) => {
        if (!cancelled) {
          showToast?.(err.response?.data?.message || 'Failed to load section menu.', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMenu(false);
      });

    return () => {
      cancelled = true;
    };
  }, [propertyId, section]);

  const sectionTables = useMemo(
    () => tables.filter((t) => t.section === section && t.status === 'ACTIVE'),
    [tables, section]
  );

  const sectionReservations = useMemo(
    () =>
      reservations.filter(
        (r) =>
          (r.section || 'DINING') === section &&
          ['PENDING', 'APPROVED', 'SEATED'].includes(r.status)
      ),
    [reservations, section]
  );

  useEffect(() => {
    setSelectedCategory('ALL');
    setSearch('');
    setReservationId('');
    setTableId('');
    setPickerTableId('');
  }, [section]);

  const handleSectionSelect = (nextSection) => {
    if (nextSection === section) return;
    if (cart.length > 0) {
      showToast?.('Clear or confirm the current ticket before changing dining section.', 'error');
      return;
    }
    setSection(nextSection);
  };

  const handleClearTicket = () => {
    setCart([]);
    setSpecialInstructions('');
    const linkedResv = reservationId
      ? sectionReservations.find((r) => String(r._id) === String(reservationId))
      : null;
    setTableId(linkedResv?.tableId || '');
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const catId = item.categoryId?._id || item.categoryId;
      if (selectedCategory !== 'ALL' && catId !== selectedCategory) return false;
      if (!q) return true;
      return `${item.name} ${item.shortDescription || ''} ${item.cuisineType || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, selectedCategory, search]);

  const openDishPicker = (dish) => {
    const availableServings = (dish.servingOptions || []).filter((s) => s.isAvailable !== false);
    const defaultServing =
      availableServings.find((s) => s.isDefault) || availableServings[0] || dish.servingOptions?.[0];
    const validTicketTable =
      tableId && sectionTables.some((t) => String(t._id) === String(tableId)) ? tableId : '';
    setPickerItem(dish);
    setPickerTableId(cart.length > 0 ? validTicketTable : validTicketTable);
    setPickerServingId(defaultServing?._id || '');
    setPickerAddonIds([]);
    setPickerQty(1);
    setPickerNotes('');
  };

  const toggleAddon = (group, optionId) => {
    const maxSel = Number(group.maxSelections || 1);
    setPickerAddonIds((prev) => {
      if (prev.includes(optionId)) {
        return prev.filter((id) => id !== optionId);
      }
      const groupOptionIds = new Set((group.options || []).map((o) => o._id));
      const selectedInGroup = prev.filter((id) => groupOptionIds.has(id));
      if (selectedInGroup.length >= maxSel) {
        if (maxSel === 1) {
          return [...prev.filter((id) => !groupOptionIds.has(id)), optionId];
        }
        return prev;
      }
      return [...prev, optionId];
    });
  };

  const addPickerToCart = () => {
    if (!pickerItem) return;
    const chosenTableId = cart.length > 0 ? tableId : pickerTableId;
    const matchedTable = sectionTables.find((t) => String(t._id) === String(chosenTableId));
    if (!matchedTable) {
      showToast?.(
        `Please select an active ${SECTIONS.find((s) => s.value === section)?.label || ''} table before adding a dish.`,
        'error'
      );
      return;
    }
    const serving =
      (pickerItem.servingOptions || []).find((s) => String(s._id) === String(pickerServingId)) ||
      pickerItem.servingOptions?.[0];
    if (!serving) {
      showToast?.('Select a valid serving size.', 'error');
      return;
    }
    const chosenAddons = [];
    for (const group of pickerItem.customizationGroups || []) {
      const selectedOpts = (group.options || []).filter((o) => pickerAddonIds.includes(o._id));
      if (group.required && selectedOpts.length < Number(group.minSelections || 1)) {
        showToast?.(`Select required option(s) under ${group.title}.`, 'error');
        return;
      }
      for (const opt of selectedOpts) {
        chosenAddons.push({
          optionId: opt._id,
          name: opt.name,
          additionalPrice: Number(opt.additionalPrice || 0),
        });
      }
    }
    if (cart.length === 0) {
      setTableId(matchedTable._id);
    }
    const addonsSum = chosenAddons.reduce((sum, a) => sum + a.additionalPrice, 0);
    const unitTotal = Number(serving.price || 0) + addonsSum;
    setCart((prev) => [
      ...prev,
      {
        cartKey: `${pickerItem._id}-${serving._id || serving.name}-${Date.now()}-${Math.random()}`,
        menuItemId: pickerItem._id,
        name: pickerItem.name,
        tableId: matchedTable._id,
        tableNumber: matchedTable.tableNumber,
        servingOptionId: serving._id,
        servingName: serving.name,
        unitPrice: Number(serving.price || 0),
        addons: chosenAddons,
        addonOptionIds: chosenAddons.map((a) => a.optionId),
        quantity: Number(pickerQty || 1),
        lineEstimatedTotal: unitTotal * Number(pickerQty || 1),
        specialInstructions: pickerNotes.trim(),
      },
    ]);
    setPickerItem(null);
  };

  const updateCartQty = (cartKey, delta) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.cartKey !== cartKey) return line;
          const nextQty = line.quantity + delta;
          if (nextQty <= 0) return null;
          const unitPlusAddons =
            line.unitPrice + line.addons.reduce((sum, a) => sum + a.additionalPrice, 0);
          return { ...line, quantity: nextQty, lineEstimatedTotal: unitPlusAddons * nextQty };
        })
        .filter(Boolean)
    );
  };

  const subtotalEstimate = cart.reduce((sum, l) => sum + l.lineEstimatedTotal, 0);
  const taxEstimate = Math.round(subtotalEstimate * 0.05 * 100) / 100;
  const totalEstimate = subtotalEstimate + taxEstimate;

  const handleConfirmOrder = async (e) => {
    e.preventDefault();
    if (!tableId) {
      showToast?.('Table selection is mandatory for restaurant orders.', 'error');
      return;
    }
    if (!cart.length) {
      showToast?.('Add at least one menu item before confirming.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const selectedTable = sectionTables.find((t) => String(t._id) === String(tableId));
      const res = await adminApi.createRestaurantOrder({
        section,
        tableId,
        tableNumber: selectedTable?.tableNumber,
        reservationId: reservationId || undefined,
        guestId: guestId || undefined,
        guestName: guestName.trim() || undefined,
        specialInstructions: specialInstructions.trim(),
        items: cart.map((line) => ({
          menuItemId: line.menuItemId,
          servingOptionId: line.servingOptionId,
          servingName: line.servingName,
          addonOptionIds: line.addonOptionIds,
          quantity: line.quantity,
          specialInstructions: line.specialInstructions,
        })),
        idempotencyKey: `pos-${propertyId}-${tableId}-${Date.now()}`,
      });
      setCart([]);
      setTableId('');
      setSpecialInstructions('');
      showToast?.(`Restaurant order ${res?.order?.orderNumber || ''} created!`);
      onOrderCreated?.(res);
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Failed to create restaurant order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        {/* Step 1: Dining Section + Reservation & Guest */}
        <div className="rounded-xl border border-[#E6E0D4] bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-[0.15em] text-[#8A6A33] font-semibold">
                Staff Order Entry
              </div>
              <h2 className="font-serif text-lg font-medium text-[#1C1917]">
                1. Select Dining Section &amp; Guest Details
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SECTIONS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => handleSectionSelect(s.value)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    section === s.value
                      ? 'bg-[#542B32] text-white'
                      : 'border border-[#E6E0D4] bg-[#FAF8F4] text-[#57534E]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Link Reservation (Optional)
              </label>
              <select
                value={reservationId}
                onChange={(e) => {
                  const id = e.target.value;
                  setReservationId(id);
                  const found = sectionReservations.find((r) => r._id === id);
                  if (found) {
                    setGuestName(found.guestName || '');
                    if (found.tableId && cart.length === 0) {
                      setTableId(found.tableId);
                    }
                  }
                }}
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
              >
                <option value="">Walk-in / No reservation</option>
                {sectionReservations.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.reservationNumber} · {r.guestName} ({r.timeSlot})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Registered Guest (Optional)
              </label>
              <select
                value={guestId}
                onChange={(e) => {
                  const id = e.target.value;
                  setGuestId(id);
                  const found = guests.find((g) => g.id === id);
                  if (found && !guestName) setGuestName(found.fullName || found.name || '');
                }}
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
              >
                <option value="">None / Walk-in guest</option>
                {guests.slice(0, 60).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName || g.name} ({g.phone || g.email || 'Guest'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Guest Name (Optional)
              </label>
              <input
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Walk-in guest name"
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
              />
            </div>
          </div>

          {!sectionTables.length && (
            <p className="text-[11px] text-rose-600">
              No active tables configured for {SECTIONS.find((s) => s.value === section)?.label}. Add tables in the Tables tab first.
            </p>
          )}
        </div>

        {/* Step 3: Dish Browser */}
        <div className="rounded-xl border border-[#E6E0D4] bg-white p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">
              2. Select Dishes ({SECTIONS.find((s) => s.value === section)?.label})
            </h2>
            <div className="relative sm:w-64">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-[#1C1917] text-white'
                  : 'bg-[#FAF8F4] text-[#57534E] border border-[#E6E0D4]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedCategory(cat._id)}
                className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                  selectedCategory === cat._id
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#FAF8F4] text-[#57534E] border border-[#E6E0D4]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {loadingMenu ? (
            <div className="py-10 text-center text-sm text-[#57534E]">Loading available dishes...</div>
          ) : !filteredItems.length ? (
            <div className="py-10 text-center text-sm text-[#57534E]">
              No published available dishes found in this section. Publish dishes in Menu Management first.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredItems.map((dish) => {
                const defaultOpt =
                  dish.servingOptions?.find((o) => o.isDefault) || dish.servingOptions?.[0];
                return (
                  <button
                    key={dish._id}
                    type="button"
                    onClick={() => openDishPicker(dish)}
                    className="flex items-start gap-3 text-left rounded-xl border border-[#E6E0D4] p-3 hover:border-[#C4A46A] hover:bg-[#FAF8F4]/70 transition cursor-pointer"
                  >
                    {dish.imageUrl ? (
                      <img
                        src={dish.imageUrl}
                        alt={dish.name}
                        className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[#E6E0D4]"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-[#FAF8F4] border border-[#E6E0D4] flex items-center justify-center shrink-0 text-[#8A6A33]">
                        <UtensilsCrossed className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm text-[#1C1917] truncate">{dish.name}</div>
                      <div className="text-[11px] text-[#57534E] line-clamp-2 mt-0.5">
                        {dish.shortDescription || dish.categoryId?.name}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[#542B32]">
                          {defaultOpt ? `${defaultOpt.name} · ${formatINR(defaultOpt.price)}` : 'Select'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8A6A33]">
                          <Plus className="w-3.5 h-3.5" /> Add
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Step 4 & 5: Order Ticket Summary */}
      <form
        onSubmit={handleConfirmOrder}
        className="rounded-xl border border-[#E6E0D4] bg-white p-4 h-fit sticky top-4 space-y-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)]"
      >
        <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#8A6A33] font-semibold">
              Order Ticket
            </div>
            <h3 className="font-serif text-lg font-medium text-[#1C1917]">
              {SECTIONS.find((s) => s.value === section)?.label}
              {tableId ? ` · Table ${sectionTables.find((t) => String(t._id) === String(tableId))?.tableNumber || ''}` : ' · Select table in dish'}
            </h3>
            {guestName.trim() && (
              <div className="text-[11px] text-[#57534E]">Guest: {guestName.trim()}</div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={handleClearTicket}
                className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50 cursor-pointer"
              >
                Clear Ticket
              </button>
            )}
            <ShoppingBag className="w-5 h-5 text-[#542B32]" />
          </div>
        </div>

        {!cart.length ? (
          <div className="py-8 text-center text-xs text-[#57534E]">
            Click dishes from the menu to add serving sizes, add-ons, and quantities.
          </div>
        ) : (
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {cart.map((line) => (
              <div
                key={line.cartKey}
                className="rounded-lg border border-[#F0ECE1] bg-[#FAF8F4] p-2.5 text-xs space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#1C1917]">{line.name}</div>
                    <div className="text-[#57534E]">
                      {line.servingName} · {formatINR(line.unitPrice)}
                    </div>
                    {line.addons.length > 0 && (
                      <div className="text-[11px] text-[#8A6A33]">
                        + {line.addons.map((a) => `${a.name} (+${formatINR(a.additionalPrice)})`).join(', ')}
                      </div>
                    )}
                    {line.specialInstructions && (
                      <div className="text-[11px] italic text-slate-600">
                        Note: {line.specialInstructions}
                      </div>
                    )}
                  </div>
                  <div className="font-mono font-semibold text-[#1C1917]">
                    {formatINR(line.lineEstimatedTotal)}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.cartKey, -1)}
                      className="p-1 rounded border border-[#E6E0D4] bg-white hover:bg-slate-50"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono w-5 text-center font-semibold">{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.cartKey, 1)}
                      className="p-1 rounded border border-[#E6E0D4] bg-white hover:bg-slate-50"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateCartQty(line.cartKey, -line.quantity)}
                    className="text-rose-600 hover:text-rose-700 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#57534E] mb-1">
            Kitchen Instructions (Optional)
          </label>
          <textarea
            rows={2}
            value={specialInstructions}
            onChange={(e) => setSpecialInstructions(e.target.value)}
            placeholder="Allergies, pacing, or table notes..."
            className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
          />
        </div>

        <div className="border-t border-[#E6E0D4] pt-3 space-y-1 text-xs">
          <div className="flex justify-between text-[#57534E]">
            <span>Est. Subtotal</span>
            <span className="font-mono">{formatINR(subtotalEstimate)}</span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>Est. Taxes (5% GST)</span>
            <span className="font-mono">{formatINR(taxEstimate)}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-[#1C1917] pt-1">
            <span>Est. Total</span>
            <span className="font-mono">{formatINR(totalEstimate)}</span>
          </div>
          <p className="text-[11px] text-[#78716C]">
            Final prices, taxes, and restaurant bill are computed authoritatively by the backend.
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting || !cart.length || !tableId}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          {submitting ? 'Confirming Order...' : 'Confirm Restaurant Order'}
        </button>
      </form>

      {/* Serving Size & Customization Picker Modal */}
      <Modal
        open={Boolean(pickerItem)}
        onClose={() => setPickerItem(null)}
        title={pickerItem?.name || 'Configure Dish'}
      >
        {pickerItem && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border border-[#E6E0D4] bg-[#FAF8F4] p-3">
              <label className="block text-xs font-semibold uppercase tracking-[0.1em] text-[#542B32] mb-1.5">
                Dining Table ({SECTIONS.find((s) => s.value === section)?.label}) *
              </label>
              <select
                required
                disabled={cart.length > 0}
                value={cart.length > 0 ? tableId : pickerTableId}
                onChange={(e) => setPickerTableId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white disabled:bg-[#F3EFE7] disabled:text-[#542B32] disabled:font-semibold"
              >
                <option value="">Select active table...</option>
                {sectionTables.map((t) => (
                  <option key={t._id} value={t._id}>
                    Table {t.tableNumber}{t.tableName ? ` — ${t.tableName}` : ''} ({t.capacity} seats)
                    {!t.isAvailable ? ' [Occupied]' : ''}
                  </option>
                ))}
              </select>
              {cart.length > 0 && (
                <p className="text-[11px] text-[#8A6A33] mt-1">
                  Locked to Table {sectionTables.find((t) => String(t._id) === String(tableId))?.tableNumber || ''} for this ticket. Clear ticket to switch tables.
                </p>
              )}
              {!sectionTables.length && (
                <p className="text-[11px] text-rose-600 mt-1">
                  No active tables configured for {SECTIONS.find((s) => s.value === section)?.label}.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.1em] text-[#542B32] mb-2">
                Select Serving Size
              </label>
              <div className="space-y-1.5">
                {(pickerItem.servingOptions || [])
                  .filter((o) => o.isAvailable !== false)
                  .map((option) => (
                    <label
                      key={option._id || option.name}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 cursor-pointer text-xs ${
                        String(pickerServingId) === String(option._id)
                          ? 'border-[#542B32] bg-[#FAF8F4]'
                          : 'border-[#E6E0D4]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <input
                          type="radio"
                          name="posServing"
                          checked={String(pickerServingId) === String(option._id)}
                          onChange={() => setPickerServingId(option._id)}
                        />
                        {option.name}
                      </span>
                      <span className="font-mono font-semibold">{formatINR(option.price)}</span>
                    </label>
                  ))}
              </div>
            </div>

            {(pickerItem.customizationGroups || []).map((group) => (
              <div key={group._id || group.title}>
                <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#542B32] mb-1.5">
                  {group.title}{' '}
                  <span className="text-[11px] font-normal text-[#57534E]">
                    ({group.required ? 'Required' : 'Optional'}, up to {group.maxSelections || 1})
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(group.options || [])
                    .filter((o) => o.isAvailable !== false)
                    .map((opt) => (
                      <label
                        key={opt._id}
                        className="flex items-center justify-between rounded-lg border border-[#E6E0D4] px-3 py-2 text-xs cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={pickerAddonIds.includes(opt._id)}
                            onChange={() => toggleAddon(group, opt._id)}
                          />
                          {opt.name}
                        </span>
                        <span className="font-mono text-[#542B32]">
                          {Number(opt.additionalPrice || 0) > 0
                            ? `+${formatINR(opt.additionalPrice)}`
                            : 'Included'}
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3">
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={pickerQty}
                  onChange={(e) => setPickerQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Special Instructions
                </label>
                <input
                  value={pickerNotes}
                  onChange={(e) => setPickerNotes(e.target.value)}
                  placeholder="e.g. Less spicy, no onion"
                  className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E0D4]">
              <button
                type="button"
                onClick={() => setPickerItem(null)}
                className="px-4 py-2 text-xs border border-[#E6E0D4] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!sectionTables.length || !(cart.length > 0 ? tableId : pickerTableId)}
                onClick={addPickerToCart}
                className="px-5 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer disabled:opacity-45"
              >
                Add to Ticket
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
