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
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [form, setForm] = useState({
    id: null,
    name: '',
    sizeSqFt: 500,
    bedType: 'King Bed',
    maxAdults: 2,
    maxChildren: 1,
    basePrice: 18000,
    description: '',
    amenitiesText: 'King Bed, Marble Bath, High-Speed Wi-Fi',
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
      description: '',
      amenitiesText: 'King Bed, Marble Bath, High-Speed Wi-Fi',
      image: IMAGES.suiteInterior,
    });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setForm({
      id: cat.id,
      name: cat.name,
      sizeSqFt: cat.sizeSqFt,
      bedType: cat.bedType,
      maxAdults: cat.maxAdults,
      maxChildren: cat.maxChildren,
      basePrice: cat.basePrice,
      description: cat.description,
      amenitiesText: (cat.amenities || []).join(', '),
      image: cat.image || IMAGES.suiteInterior,
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveRoomCategory(tenant.id, {
      id: form.id,
      name: form.name.trim(),
      sizeSqFt: Number(form.sizeSqFt),
      bedType: form.bedType.trim(),
      maxAdults: Number(form.maxAdults),
      maxChildren: Number(form.maxChildren),
      basePrice: Number(form.basePrice),
      description: form.description.trim(),
      amenities: form.amenitiesText.split(',').map((s) => s.trim()).filter(Boolean),
      image: form.image,
      mealPlans: [
        { id: 'ep', name: 'Room Only', extraPerNight: 0 },
        { id: 'cp', name: 'Breakfast Included', extraPerNight: 1800 },
      ],
    });
    setModalOpen(false);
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {categories.map((cat) => {
          const roomCount = state.rooms.filter((r) => r.categoryId === cat.id && !r.archived).length;
          return (
            <div key={cat.id} className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
              <div className="aspect-[16/9]">
                <SafeImage src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl font-medium text-[#1C1917]">{cat.name}</h2>
                    <span className="font-serif text-lg font-medium text-[#542B32] tabular-nums">
                      {formatINR(cat.basePrice)}/n
                    </span>
                  </div>
                  <div className="text-xs text-[#78716C]">
                    {cat.sizeSqFt} sq ft · {cat.bedType} · Max {cat.maxAdults}A/{cat.maxChildren}C · {roomCount} rooms linked
                  </div>
                  <p className="text-sm text-[#57534E]">{cat.description}</p>
                </div>

                <div className="pt-3 border-t border-[#F0ECE1] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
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
                min={1000}
                value={form.basePrice}
                onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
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
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">
              Save Category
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
