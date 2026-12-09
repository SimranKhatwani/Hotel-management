import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { Modal, ConfirmDialog } from '../../components/common/Modal';
import SafeImage from '../../components/common/SafeImage';
import { IMAGES } from '../../data/assets';
import { formatINR } from '../../utils/hotelLogic';

export default function RoomCategoriesPage() {
  const { tenant } = useOutletContext();
  const { state, saveRoomCategory, deleteRoomCategory } = useHotelSaaS();

  const categories = state.roomCategories.filter((c) => c.tenantId === tenant.id);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [form, setForm] = useState({
    id: null,
    name: '',
    sizeSqFt: 500,
    bedType: 'King Bed',
    maxAdults: 2,
    maxChildren: 1,
    basePrice: 18000,
    breakfastPrice: 600,
    description: '',
    amenitiesText: 'King Bed, Marble Bath, High-Speed Wi-Fi',
    totalRooms: 1,
    image: IMAGES.suiteInterior,
  });

  const openAdd = () => {
    setForm({
      id: null,
      name: '',
      sizeSqFt: 500,
      bedType: 'King Bed',
      maxAdults: 2,
      maxChildren: 1,
      basePrice: 18000,
      breakfastPrice: 600,
      description: '',
      amenitiesText: 'King Bed, Marble Bath, High-Speed Wi-Fi',
      totalRooms: 1,
      image: IMAGES.suiteInterior,
    });
    setModalOpen(true);
  };

  const openEdit = (cat, roomCount) => {
    setForm({
      id: cat.id,
      name: cat.name,
      sizeSqFt: cat.sizeSqFt,
      bedType: cat.bedType,
      maxAdults: cat.maxAdults,
      maxChildren: cat.maxChildren,
      basePrice: cat.basePrice,
      breakfastPrice: cat.breakfastPrice ?? 600,
      description: cat.description,
      amenitiesText: (cat.amenities || []).join(', '),
      totalRooms: roomCount,
      image: cat.image || IMAGES.suiteInterior,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const res = await saveRoomCategory(tenant.id, {
      id: form.id,
      name: form.name.trim(),
      sizeSqFt: Number(form.sizeSqFt),
      bedType: form.bedType.trim(),
      maxAdults: Number(form.maxAdults),
      maxChildren: Number(form.maxChildren),
      basePrice: Number(form.basePrice),
      breakfastPrice: Number(form.breakfastPrice || 0),
      description: form.description.trim(),
      amenities: form.amenitiesText.split(',').map((s) => s.trim()).filter(Boolean),
      totalRooms: Number(form.totalRooms),
      image: form.image,
      mealPlans: [
        { id: 'ep', name: 'Room Only', extraPerNight: 0 },
        { id: 'cp', name: 'Breakfast Included', extraPerNight: Number(form.breakfastPrice || 0) },
      ],
    });
    setSaving(false);
    if (res?.ok) setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Suite Architecture
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Room Categories
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Configure suite tiers, occupancy limits, and base nightly tariffs.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const roomCount = cat.totalRooms ?? state.rooms.filter((r) => r.categoryId === cat.id && !r.archived).length;
          return (
            <div key={cat.id} className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="h-44 overflow-hidden">
                <SafeImage src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-serif text-lg font-medium text-[#1C1917]">{cat.name}</h2>
                    <div className="text-right shrink-0">
                      <div className="font-serif text-base font-medium text-[#542B32] tabular-nums">
                        {formatINR(cat.basePrice)}/n
                      </div>
                      <div className="text-[11px] text-[#78716C] tabular-nums">
                        +{formatINR(cat.breakfastPrice ?? 600)}/n breakfast
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold bg-[#FAF3E0] text-[#854D0E] border border-[#EAD6A4] tabular-nums">
                      {roomCount} {roomCount === 1 ? 'Room Present' : 'Rooms Present'}
                    </span>
                    <span>{cat.sizeSqFt} sq ft · {cat.bedType} · Max {cat.maxAdults}A/{cat.maxChildren}C</span>
                  </div>
                  <p className="text-xs text-[#57534E] line-clamp-2">{cat.description}</p>
                </div>

                <div className="pt-2.5 border-t border-[#F0ECE1] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-[#57534E] font-medium">Rooms:</span>
                    <button
                      type="button"
                      disabled={roomCount <= 0}
                      onClick={() => saveRoomCategory(tenant.id, { ...cat, totalRooms: Math.max(0, roomCount - 1) })}
                      className="w-7 h-7 rounded border border-[#E6E0D4] font-semibold hover:bg-[#FAF8F4] disabled:opacity-40 cursor-pointer"
                      aria-label="Decrease room count"
                    >
                      −
                    </button>
                    <span className="w-7 text-center font-semibold tabular-nums">{roomCount}</span>
                    <button
                      type="button"
                      onClick={() => saveRoomCategory(tenant.id, { ...cat, totalRooms: roomCount + 1 })}
                      className="w-7 h-7 rounded border border-[#E6E0D4] font-semibold hover:bg-[#FAF8F4] cursor-pointer"
                      aria-label="Increase room count"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(cat, roomCount)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cat.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Room Category' : 'Add Room Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Base Price (INR) *</label>
              <input
                type="number"
                required
                min={0}
                value={form.basePrice}
                onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Breakfast Price / Night (INR) *</label>
              <input
                type="number"
                required
                min={0}
                value={form.breakfastPrice}
                onChange={(e) => setForm({ ...form, breakfastPrice: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Size (sq ft)</label>
              <input
                type="number"
                value={form.sizeSqFt}
                onChange={(e) => setForm({ ...form, sizeSqFt: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bed Type</label>
              <input
                type="text"
                value={form.bedType}
                onChange={(e) => setForm({ ...form, bedType: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Max Adults</label>
              <input
                type="number"
                min={1}
                value={form.maxAdults}
                onChange={(e) => setForm({ ...form, maxAdults: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Max Children</label>
              <input
                type="number"
                min={0}
                value={form.maxChildren}
                onChange={(e) => setForm({ ...form, maxChildren: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Number of Rooms in This Category *
              </label>
              <input
                type="number"
                min={0}
                max={500}
                required
                value={form.totalRooms}
                onChange={(e) => setForm({ ...form, totalRooms: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Shows how many physical rooms belong to this category. Increasing adds available room numbers; decreasing removes unbooked idle rooms.
              </p>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Amenities (comma-separated)</label>
            <input
              type="text"
              value={form.amenitiesText}
              onChange={(e) => setForm({ ...form, amenitiesText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Image Asset</label>
            <select
              value={form.image}
              onChange={(e) => setForm({ ...form, image: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              <option value={IMAGES.suiteInterior}>Presidential Suite Interior</option>
              <option value={IMAGES.jaipurHero}>Courtyard View</option>
              <option value={IMAGES.udaipurHero}>Poolside Marble Terrace</option>
              <option value={IMAGES.mumbaiHero}>Aravalli Heritage Wing</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer disabled:opacity-60">
              {saving ? 'Saving…' : 'Save Category'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => deleteRoomCategory(confirmDeleteId)}
        title="Delete Room Category?"
        message="Categories with active rooms cannot be deleted until rooms are reassigned."
        confirmLabel="Delete Category"
      />
    </div>
  );
}
