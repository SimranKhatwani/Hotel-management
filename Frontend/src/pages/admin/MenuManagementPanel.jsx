import React, { useEffect, useState } from 'react';
import { Archive, ChevronDown, ChevronUp, Eye, Globe, ImagePlus, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { adminApi } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';

const SECTIONS = [
  { value: 'DINING', label: 'Dining' },
  { value: 'HIGH_TEA', label: 'High Tea' },
  { value: 'POOLSIDE_DINING', label: 'Poolside Dining' },
];
const FOOD_TYPES = ['VEGETARIAN', 'NON_VEGETARIAN', 'VEGAN', 'EGG'];
const EMPTY_FORM = {
  id: '',
  categoryId: '',
  name: '',
  shortDescription: '',
  description: '',
  cuisineType: '',
  foodType: 'VEGETARIAN',
  imageUrl: '',
  ingredientsText: '',
  allergensText: '',
  preparationTimeMinutes: '',
  spicyLevel: 'NONE',
  isChefSpecial: false,
  isRecommended: false,
  isNewItem: false,
  allowSpecialInstructions: true,
  isAvailable: true,
  roomServiceAvailable: false,
  mealPeriod: 'ALL_DAY',
  availableFrom: '',
  availableTo: '',
  isPublished: false,
  displayOrder: 0,
  servingOptions: [{ name: 'Regular', price: '', isDefault: true, isAvailable: true }],
  customizationGroups: [],
};

function formFromItem(item) {
  return {
    ...EMPTY_FORM,
    ...item,
    id: item._id,
    categoryId: item.categoryId?._id || item.categoryId || '',
    ingredientsText: (item.ingredients || []).join(', '),
    allergensText: (item.allergens || []).join(', '),
    servingOptions: (item.servingOptions || []).map((option) => ({ ...option })),
    customizationGroups: (item.customizationGroups || []).map((group) => ({
      ...group,
      options: (group.options || []).map((option) => ({ ...option })),
    })),
  };
}

function splitList(value) {
  return String(value || '').split(/[,\\n]/).map((entry) => entry.trim()).filter(Boolean);
}

function ToggleField({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

export default function MenuManagementPanel({ propertyId }) {
  const [section, setSection] = useState('DINING');
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [categoryDisplayOrder, setCategoryDisplayOrder] = useState(0);
  const [editingCategoryId, setEditingCategoryId] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  async function loadMenu() {
    setLoading(true);
    setError('');
    try {
      const [categoryResult, itemResult] = await Promise.all([
        adminApi.getMenuCategories({ propertyId, section, limit: 100 }),
        adminApi.getMenuItems({ propertyId, section, limit: 100, includeArchived }),
      ]);
      setCategories(categoryResult.categories || []);
      setItems(itemResult.items || []);
    } catch (loadError) {
      setError(loadError.response?.data?.message || loadError.message || 'Could not load menu data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMenu();
  }, [propertyId, section, includeArchived]);

  useEffect(() => {
    const onSync = (event) => {
      if (!event?.detail?.type || event.detail.type === 'menu') {
        loadMenu();
      }
    };
    window.addEventListener('dining-sync', onSync);
    return () => window.removeEventListener('dining-sync', onSync);
  }, [propertyId, section, includeArchived]);

  useEffect(() => {
    setCategoryFilter('ALL');
  }, [section]);

  const activeCategories = categories.filter((category) => category.status === 'ACTIVE' && !category.isArchived);
  const visibleItems = items.filter((item) =>
    `${item.name} ${item.shortDescription || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  ).filter((item) => (
    categoryFilter === 'ALL' || (item.categoryId?._id || item.categoryId) === categoryFilter
  )).filter((item) => {
    if (availabilityFilter === 'AVAILABLE') return item.status === 'ACTIVE' && item.isAvailable && !item.isArchived;
    if (availabilityFilter === 'UNAVAILABLE') return item.status !== 'ACTIVE' || !item.isAvailable;
    if (availabilityFilter === 'PUBLISHED') return item.isPublished && !item.isArchived;
    if (availabilityFilter === 'UNPUBLISHED') return !item.isPublished && !item.isArchived;
    return true;
  });
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  function openCreateItem() {
    setForm({
      ...EMPTY_FORM,
      categoryId: activeCategories[0]?._id || '',
    });
    setModalOpen(true);
  }

  function openEditItem(item) {
    setForm(formFromItem(item));
    setModalOpen(true);
  }

  async function saveCategory(event) {
    event.preventDefault();
    setCategoryBusy(true);
    setError('');
    try {
      const payload = { name: categoryName, description: categoryDescription, displayOrder: Number(categoryDisplayOrder), section };
      if (editingCategoryId) await adminApi.updateMenuCategory(editingCategoryId, payload);
      else await adminApi.createMenuCategory(payload, propertyId);
      setCategoryName('');
      setCategoryDescription('');
      setCategoryDisplayOrder(0);
      setEditingCategoryId('');
      await loadMenu();
    } catch (saveError) {
      setError(saveError.response?.data?.message || saveError.message || 'Could not save menu category.');
    } finally {
      setCategoryBusy(false);
    }
  }

  async function archiveCategory(categoryId) {
    setError('');
    try {
      await adminApi.archiveMenuCategory(categoryId);
      await loadMenu();
    } catch (archiveError) {
      setError(archiveError.response?.data?.message || archiveError.message || 'Could not archive menu category.');
    }
  }

  async function moveCategory(category, direction) {
    const activeIndex = activeCategories.findIndex((entry) => entry._id === category._id);
    const targetIndex = activeIndex + direction;
    if (activeIndex < 0 || targetIndex < 0 || targetIndex >= activeCategories.length) return;
    const reordered = [...activeCategories];
    reordered.splice(activeIndex, 1);
    reordered.splice(targetIndex, 0, category);
    setError('');
    try {
      await Promise.all(reordered.map((entry, index) =>
        adminApi.updateMenuCategory(entry._id, { displayOrder: index })
      ));
      await loadMenu();
    } catch (moveError) {
      setError(moveError.response?.data?.message || moveError.message || 'Could not reorder categories.');
    }
  }

  async function uploadImage(file) {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const response = await adminApi.uploadMenuImages([file], propertyId);
      const url = response?.assets?.[0]?.url;
      if (!url) throw new Error('The image upload did not return an image URL.');
      setField('imageUrl', url);
    } catch (uploadError) {
      setError(uploadError.response?.data?.message || uploadError.message || 'Could not upload the dish image.');
    } finally {
      setUploading(false);
    }
  }

  async function saveItem(event) {
    event.preventDefault();
    if (!form.categoryId) {
      setError('Create or select a category before saving this dish.');
      return;
    }
    if (!form.servingOptions.length || form.servingOptions.some((option) => !option.name.trim() || option.price === '')) {
      setError('Every dish needs at least one serving size with a price.');
      return;
    }
    const payload = {
      section,
      categoryId: form.categoryId,
      name: form.name,
      shortDescription: form.shortDescription,
      description: form.description,
      cuisineType: form.cuisineType,
      foodType: form.foodType,
      imageUrl: form.imageUrl,
      ingredients: splitList(form.ingredientsText),
      allergens: splitList(form.allergensText),
      preparationTimeMinutes: form.preparationTimeMinutes === '' ? null : Number(form.preparationTimeMinutes),
      spicyLevel: form.spicyLevel,
      isChefSpecial: form.isChefSpecial,
      isRecommended: form.isRecommended,
      isNewItem: form.isNewItem,
      allowSpecialInstructions: form.allowSpecialInstructions,
      isAvailable: form.isAvailable,
      roomServiceAvailable: form.roomServiceAvailable,
      isPublished: form.isPublished,
      displayOrder: Number(form.displayOrder || 0),
      servingOptions: form.servingOptions.map((option, index) => ({
        ...option,
        price: Number(option.price),
        displayOrder: index,
      })),
      customizationGroups: form.customizationGroups,
    };
    setSaving(true);
    setError('');
    try {
      if (form.id) await adminApi.updateMenuItem(form.id, payload);
      else await adminApi.createMenuItem(payload, propertyId);
      setModalOpen(false);
      await loadMenu();
    } catch (saveError) {
      setError(saveError.response?.data?.message || saveError.message || 'Could not save menu item.');
    } finally {
      setSaving(false);
    }
  }

  async function archiveItem(itemId) {
    setError('');
    try {
      await adminApi.archiveMenuItem(itemId);
      await loadMenu();
    } catch (archiveError) {
      setError(archiveError.response?.data?.message || archiveError.message || 'Could not archive menu item.');
    }
  }

  async function restoreItem(itemId) {
    setError('');
    try {
      await adminApi.restoreMenuItem(itemId);
      await loadMenu();
    } catch (restoreError) {
      setError(restoreError.response?.data?.message || restoreError.message || 'Could not restore menu item.');
    }
  }

  async function toggleQuickFlag(item, patch) {
    setError('');
    try {
      await adminApi.updateMenuItem(item._id, {
        ...patch,
        section: item.section || section,
      });
      await loadMenu();
    } catch (toggleError) {
      setError(toggleError.response?.data?.message || toggleError.message || 'Could not update menu item.');
    }
  }

  function updateServingOption(index, field, value) {
    setForm((current) => ({
      ...current,
      servingOptions: current.servingOptions.map((option, optionIndex) => ({
        ...option,
        ...(optionIndex === index ? { [field]: value } : {}),
        ...(field === 'isDefault' && value && optionIndex !== index ? { isDefault: false } : {}),
      })),
    }));
  }

  function updateCustomizationGroup(groupIndex, field, value) {
    setForm((current) => ({
      ...current,
      customizationGroups: current.customizationGroups.map((group, index) =>
        index === groupIndex ? { ...group, [field]: value } : group
      ),
    }));
  }

  function updateCustomizationOption(groupIndex, optionIndex, field, value) {
    setForm((current) => ({
      ...current,
      customizationGroups: current.customizationGroups.map((group, index) => index === groupIndex
        ? {
          ...group,
          options: group.options.map((option, currentOptionIndex) =>
            currentOptionIndex === optionIndex ? { ...option, [field]: value } : option
          ),
        }
        : group
      ),
    }));
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {SECTIONS.map((entry) => (
          <button
            key={entry.value}
            type="button"
            onClick={() => setSection(entry.value)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${section === entry.value ? 'bg-[#542B32] text-white' : 'border border-[#E6E0D4] bg-white text-[#57534E]'}`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-[#E6E0D4] bg-white p-4">
          <h3 className="font-semibold text-[#1C1917]">Categories</h3>
          <form onSubmit={saveCategory} className="mt-3 space-y-2">
            <input
              required
              maxLength={100}
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
              placeholder="Category name"
              className="w-full rounded-lg border border-[#E6E0D4] px-3 py-2 text-sm"
            />
            <input
              maxLength={500}
              value={categoryDescription}
              onChange={(event) => setCategoryDescription(event.target.value)}
              placeholder="Description (optional)"
              className="w-full rounded-lg border border-[#E6E0D4] px-3 py-2 text-sm"
            />
            <label className="block text-xs text-slate-600">
              Display order
              <input
                type="number"
                min="0"
                value={categoryDisplayOrder}
                onChange={(event) => setCategoryDisplayOrder(event.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E6E0D4] px-3 py-2 text-sm"
              />
            </label>
            <button disabled={categoryBusy} className="inline-flex items-center gap-1 rounded-lg bg-[#542B32] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
              <Plus className="h-3.5 w-3.5" /> {editingCategoryId ? 'Save category' : 'Add category'}
            </button>
            {editingCategoryId && (
              <button
                type="button"
                onClick={() => { setEditingCategoryId(''); setCategoryName(''); setCategoryDescription(''); setCategoryDisplayOrder(0); }}
                className="ml-2 text-xs text-slate-600 underline"
              >
                Cancel edit
              </button>
            )}
          </form>
          <ul className="mt-4 divide-y divide-[#F0ECE1]">
            {categories.map((category) => (
              <li key={category._id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className={category.status !== 'ACTIVE' || category.isArchived ? 'text-slate-400 line-through' : 'text-slate-700'}>
                  {category.name}
                </span>
                {!category.isArchived && (
                  <span className="flex gap-1">
                    {category.status === 'ACTIVE' && (
                      <>
                        <button type="button" aria-label={`Move ${category.name} up`} onClick={() => moveCategory(category, -1)} className="rounded p-1 text-slate-500 hover:bg-slate-100">
                          <ChevronUp className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" aria-label={`Move ${category.name} down`} onClick={() => moveCategory(category, 1)} className="rounded p-1 text-slate-500 hover:bg-slate-100">
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`Edit ${category.name}`}
                      onClick={() => {
                        setEditingCategoryId(category._id);
                        setCategoryName(category.name);
                        setCategoryDescription(category.description || '');
                        setCategoryDisplayOrder(category.displayOrder || 0);
                      }}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Archive ${category.name}`}
                      onClick={() => archiveCategory(category._id)}
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
              </li>
            ))}
            {!categories.length && !loading && <li className="py-3 text-xs text-slate-500">No categories yet.</li>}
          </ul>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search dishes"
              className="min-w-[220px] rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm"
            />
            <div className="flex items-center gap-3">
              <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm">
                <option value="ALL">All categories</option>
                {activeCategories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
              </select>
              <select value={availabilityFilter} onChange={(event) => setAvailabilityFilter(event.target.value)} className="rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm">
                <option value="ALL">All availability</option>
                <option value="AVAILABLE">Available</option>
                <option value="UNAVAILABLE">Unavailable</option>
                <option value="PUBLISHED">Published</option>
                <option value="UNPUBLISHED">Unpublished</option>
              </select>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} />
                Include archived
              </label>
              <button
                type="button"
                onClick={openCreateItem}
                disabled={!activeCategories.length}
                className="inline-flex items-center gap-2 rounded-lg bg-[#542B32] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> Add dish
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E6E0D4] bg-white">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="bg-[#FAF8F4] text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Dish</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Serving prices</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE1]">
                {visibleItems.map((item) => (
                  <tr key={item._id} className={item.isArchived ? 'text-slate-400' : ''}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="h-10 w-12 shrink-0 rounded-lg border border-[#E6E0D4] object-cover" />
                        ) : null}
                        <div>
                          <div className="font-medium text-slate-900">{item.name}</div>
                          <div className="text-xs text-slate-500">
                            {item.foodType.replaceAll('_', ' ')}
                            {item.isChefSpecial ? ' · Chef’s Special' : ''}
                            {item.isRecommended ? ' · Recommended' : ''}
                            {item.isNewItem ? ' · New' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{item.categoryId?.name || '—'}</td>
                    <td className="px-4 py-3">
                      {(item.servingOptions || []).map((option) => (
                        <div key={option._id || option.name} className="text-xs">{option.name}: {formatINR(option.price)}</div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      {item.isArchived ? (
                        <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">Archived</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleQuickFlag(item, { isAvailable: !item.isAvailable, status: !item.isAvailable ? 'ACTIVE' : 'INACTIVE' })}
                            className={`rounded-full px-2 py-0.5 font-medium ${item.status === 'ACTIVE' && item.isAvailable ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}
                          >
                            {item.status === 'ACTIVE' && item.isAvailable ? 'Available' : 'Unavailable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleQuickFlag(item, { isPublished: !item.isPublished })}
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${item.isPublished ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}
                          >
                            <Globe className="h-3 w-3" />
                            {item.isPublished ? 'Published' : 'Draft'}
                          </button>
                          {item.roomServiceAvailable && (
                            <span className="rounded-full bg-[#542B32]/10 px-2 py-0.5 text-[#542B32]">Room Service</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" onClick={() => setDetailItem(item)} title="View details" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                        <Eye className="h-4 w-4" />
                      </button>
                      {item.isArchived ? (
                        <button type="button" onClick={() => restoreItem(item._id)} title="Restore" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                          <RotateCcw className="h-4 w-4" />
                        </button>
                      ) : (
                        <>
                          <button type="button" onClick={() => openEditItem(item)} title="Edit" className="rounded p-2 text-slate-600 hover:bg-slate-100">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => archiveItem(item._id)} title="Archive" className="rounded p-2 text-red-600 hover:bg-red-50">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!visibleItems.length && !loading && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">No menu items found for this section.</td></tr>
                )}
                {loading && <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">Loading menu…</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit menu item' : 'Add menu item'} size="lg">
        <form onSubmit={saveItem} className="space-y-5">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#542B32]">Dish information</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required maxLength={160} value={form.name} onChange={(event) => setField('name', event.target.value)} placeholder="Dish name" className="rounded-lg border px-3 py-2 text-sm" />
              <select required value={form.categoryId} onChange={(event) => setField('categoryId', event.target.value)} className="rounded-lg border px-3 py-2 text-sm">
                <option value="">Select category</option>
                {activeCategories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
              </select>
              <input value={form.shortDescription} onChange={(event) => setField('shortDescription', event.target.value)} maxLength={500} placeholder="Short description" className="rounded-lg border px-3 py-2 text-sm sm:col-span-2" />
              <textarea value={form.description} onChange={(event) => setField('description', event.target.value)} maxLength={5000} rows={3} placeholder="Detailed description" className="rounded-lg border px-3 py-2 text-sm sm:col-span-2" />
              <input value={form.cuisineType} onChange={(event) => setField('cuisineType', event.target.value)} maxLength={120} placeholder="Cuisine type" className="rounded-lg border px-3 py-2 text-sm" />
              <select value={form.foodType} onChange={(event) => setField('foodType', event.target.value)} className="rounded-lg border px-3 py-2 text-sm">
                {FOOD_TYPES.map((type) => <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>)}
              </select>
              <input value={form.ingredientsText} onChange={(event) => setField('ingredientsText', event.target.value)} placeholder="Ingredients (comma-separated)" className="rounded-lg border px-3 py-2 text-sm" />
              <input value={form.allergensText} onChange={(event) => setField('allergensText', event.target.value)} placeholder="Allergens (comma-separated)" className="rounded-lg border px-3 py-2 text-sm" />
              <input type="number" min="0" max="1440" value={form.preparationTimeMinutes} onChange={(event) => setField('preparationTimeMinutes', event.target.value)} placeholder="Preparation time (minutes)" className="rounded-lg border px-3 py-2 text-sm" />
              <select value={form.spicyLevel} onChange={(event) => setField('spicyLevel', event.target.value)} className="rounded-lg border px-3 py-2 text-sm">
                {['NONE', 'MILD', 'MEDIUM', 'HOT', 'VERY_HOT'].map((level) => <option key={level} value={level}>{level.replaceAll('_', ' ')}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <ImagePlus className="h-4 w-4" />
                {uploading ? 'Uploading image…' : 'Upload dish image'}
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => uploadImage(event.target.files?.[0])} className="max-w-[200px] text-xs" />
              </label>
              {form.imageUrl && <img src={form.imageUrl} alt="Dish preview" className="h-14 w-20 rounded-lg object-cover" />}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#542B32]">Serving sizes and prices</h3>
              <button type="button" onClick={() => setForm((current) => ({ ...current, servingOptions: [...current.servingOptions, { name: '', price: '', isDefault: false, isAvailable: true }] }))} className="text-xs font-semibold text-[#542B32]">+ Add size</button>
            </div>
            {form.servingOptions.map((option, index) => (
              <div key={option._id || index} className="grid grid-cols-1 sm:grid-cols-[1fr_110px_auto_auto_auto] items-center gap-2">
                <input required value={option.name} onChange={(event) => updateServingOption(index, 'name', event.target.value)} placeholder="Serving name" className="rounded-lg border px-3 py-2 text-sm" />
                <input required type="number" min="0" step="0.01" value={option.price} onChange={(event) => updateServingOption(index, 'price', event.target.value)} placeholder="Price" className="rounded-lg border px-3 py-2 text-sm" />
                <label className="flex items-center gap-1 text-xs"><input type="radio" checked={option.isDefault} onChange={() => updateServingOption(index, 'isDefault', true)} name="default-serving" /> Default</label>
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={option.isAvailable !== false} onChange={(event) => updateServingOption(index, 'isAvailable', event.target.checked)} /> Available</label>
                <button type="button" disabled={form.servingOptions.length === 1} onClick={() => setForm((current) => ({ ...current, servingOptions: current.servingOptions.filter((_, optionIndex) => optionIndex !== index) }))} className="text-xs text-red-600 disabled:opacity-40">Remove</button>
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#542B32]">Add-ons and customizations</h3>
              <button type="button" onClick={() => setForm((current) => ({
                ...current,
                customizationGroups: [...current.customizationGroups, {
                  name: '',
                  description: '',
                  isRequired: false,
                  minSelections: 0,
                  maxSelections: 1,
                  options: [{ name: '', additionalPrice: 0, isAvailable: true }],
                }],
              }))} className="text-xs font-semibold text-[#542B32]">+ Add group</button>
            </div>
            {form.customizationGroups.map((group, groupIndex) => (
              <div key={group._id || groupIndex} className="space-y-2 rounded-lg border border-[#E6E0D4] p-3">
                <div className="flex gap-2">
                  <input value={group.name} onChange={(event) => updateCustomizationGroup(groupIndex, 'name', event.target.value)} placeholder="Group name (e.g. Extra toppings)" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" />
                  <button type="button" onClick={() => setForm((current) => ({ ...current, customizationGroups: current.customizationGroups.filter((_, index) => index !== groupIndex) }))} className="text-xs text-red-600">Remove group</button>
                </div>
                <div className="flex flex-wrap gap-3">
                  <ToggleField
                    label="Required"
                    checked={group.isRequired}
                    onChange={(value) => {
                      updateCustomizationGroup(groupIndex, 'isRequired', value);
                      if (value && group.minSelections < 1) updateCustomizationGroup(groupIndex, 'minSelections', 1);
                    }}
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-600">Min
                    <input type="number" min="0" value={group.minSelections} onChange={(event) => updateCustomizationGroup(groupIndex, 'minSelections', Number(event.target.value))} className="w-16 rounded border px-2 py-1" />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-600">Max
                    <input type="number" min="1" value={group.maxSelections} onChange={(event) => updateCustomizationGroup(groupIndex, 'maxSelections', Number(event.target.value))} className="w-16 rounded border px-2 py-1" />
                  </label>
                </div>
                {group.options.map((option, optionIndex) => (
                  <div key={option._id || optionIndex} className="grid grid-cols-[1fr_110px_auto_auto] gap-2">
                    <input value={option.name} onChange={(event) => updateCustomizationOption(groupIndex, optionIndex, 'name', event.target.value)} placeholder="Option name" className="rounded-lg border px-3 py-2 text-sm" />
                    <input type="number" min="0" step="0.01" value={option.additionalPrice} onChange={(event) => updateCustomizationOption(groupIndex, optionIndex, 'additionalPrice', Number(event.target.value))} aria-label="Additional price" className="rounded-lg border px-3 py-2 text-sm" />
                    <label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={option.isAvailable !== false} onChange={(event) => updateCustomizationOption(groupIndex, optionIndex, 'isAvailable', event.target.checked)} /> Available</label>
                    <button type="button" onClick={() => updateCustomizationGroup(groupIndex, 'options', group.options.filter((_, index) => index !== optionIndex))} className="text-xs text-red-600">Remove</button>
                  </div>
                ))}
                <button type="button" onClick={() => updateCustomizationGroup(groupIndex, 'options', [...group.options, { name: '', additionalPrice: 0, isAvailable: true }])} className="text-xs text-[#542B32]">+ Add option</button>
              </div>
            ))}
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <ToggleField label="Available" checked={form.isAvailable} onChange={(value) => setField('isAvailable', value)} />
            <ToggleField label="Offer for Room Service" checked={form.roomServiceAvailable} onChange={(value) => setField('roomServiceAvailable', value)} />
            <ToggleField label="Publish to customers" checked={form.isPublished} onChange={(value) => setField('isPublished', value)} />
            <ToggleField label="Chef’s special" checked={form.isChefSpecial} onChange={(value) => setField('isChefSpecial', value)} />
            <ToggleField label="Recommended" checked={form.isRecommended} onChange={(value) => setField('isRecommended', value)} />
            <ToggleField label="New item" checked={form.isNewItem} onChange={(value) => setField('isNewItem', value)} />
            <ToggleField label="Allow special instructions" checked={form.allowSpecialInstructions} onChange={(value) => setField('allowSpecialInstructions', value)} />
            <label className="flex items-center gap-2 text-xs text-slate-600">Display order
              <input type="number" min="0" value={form.displayOrder} onChange={(event) => setField('displayOrder', event.target.value)} className="w-20 rounded border px-2 py-1" />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600">Meal Period
              <select value={form.mealPeriod || 'ALL_DAY'} onChange={(event) => setField('mealPeriod', event.target.value)} className="rounded border px-2 py-1 text-xs">
                <option value="ALL_DAY">All Day</option>
                <option value="BREAKFAST">Breakfast</option>
                <option value="LUNCH">Lunch</option>
                <option value="HIGH_TEA">High Tea</option>
                <option value="DINNER">Dinner</option>
                <option value="LATE_NIGHT">Late Night</option>
              </select>
            </label>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>Hours</span>
              <input type="time" value={form.availableFrom || ''} onChange={(event) => setField('availableFrom', event.target.value)} className="rounded border px-2 py-1" />
              <span>–</span>
              <input type="time" value={form.availableTo || ''} onChange={(event) => setField('availableTo', event.target.value)} className="rounded border px-2 py-1" />
            </div>
          </section>

          <div className="flex justify-end gap-2 border-t pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
            <button disabled={saving || uploading} className="rounded-lg bg-[#542B32] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {saving ? 'Saving…' : 'Save menu item'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailItem)} onClose={() => setDetailItem(null)} title={detailItem?.name || 'Menu item details'}>
        {detailItem && (
          <div className="space-y-4 text-sm">
            {detailItem.imageUrl && (
              <img src={detailItem.imageUrl} alt={detailItem.name} className="h-44 w-full rounded-xl border border-[#E6E0D4] object-cover" />
            )}
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-[#FAF8F4] border border-[#E6E0D4] px-2.5 py-1 font-medium">{detailItem.section.replaceAll('_', ' ')}</span>
              <span className="rounded-full bg-[#FAF8F4] border border-[#E6E0D4] px-2.5 py-1 font-medium">{detailItem.foodType.replaceAll('_', ' ')}</span>
              {detailItem.cuisineType && <span className="rounded-full bg-[#FAF8F4] border border-[#E6E0D4] px-2.5 py-1">{detailItem.cuisineType}</span>}
              {detailItem.preparationTimeMinutes ? <span className="rounded-full bg-[#FAF8F4] border border-[#E6E0D4] px-2.5 py-1">{detailItem.preparationTimeMinutes} min</span> : null}
              <span className="rounded-full bg-[#FAF8F4] border border-[#E6E0D4] px-2.5 py-1">Spice: {detailItem.spicyLevel}</span>
            </div>
            {(detailItem.shortDescription || detailItem.description) && (
              <p className="text-slate-600 leading-relaxed">{detailItem.description || detailItem.shortDescription}</p>
            )}
            <div>
              <h4 className="font-semibold text-[#542B32] mb-1.5">Serving sizes &amp; prices</h4>
              <div className="space-y-1">
                {(detailItem.servingOptions || []).map((option) => (
                  <div key={option._id || option.name} className="flex items-center justify-between rounded-lg bg-[#FAF8F4] px-3 py-1.5 text-xs">
                    <span>{option.name}{option.isDefault ? ' (Default)' : ''}{option.isAvailable === false ? ' · Unavailable' : ''}</span>
                    <span className="font-mono font-semibold">{formatINR(option.price)}</span>
                  </div>
                ))}
              </div>
            </div>
            {Boolean(detailItem.customizationGroups?.length) && (
              <div>
                <h4 className="font-semibold text-[#542B32] mb-1.5">Add-ons &amp; customizations</h4>
                <div className="space-y-2">
                  {detailItem.customizationGroups.map((group) => (
                    <div key={group._id || group.title} className="rounded-lg border border-[#E6E0D4] p-2.5 text-xs">
                      <div className="font-semibold text-slate-800">{group.title} ({group.required ? 'Required' : 'Optional'}, max {group.maxSelections})</div>
                      <div className="mt-1 space-y-0.5 text-slate-600">
                        {(group.options || []).map((option) => (
                          <div key={option._id || option.name} className="flex justify-between">
                            <span>{option.name}</span>
                            <span className="font-mono">+{formatINR(option.additionalPrice || 0)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {(detailItem.ingredients?.length || detailItem.allergens?.length) ? (
              <div className="text-xs text-slate-600 space-y-1">
                {detailItem.ingredients?.length ? <div><strong>Ingredients:</strong> {detailItem.ingredients.join(', ')}</div> : null}
                {detailItem.allergens?.length ? <div><strong>Allergens:</strong> {detailItem.allergens.join(', ')}</div> : null}
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </section>
  );
}
