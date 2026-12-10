import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatINR } from '../../utils/hotelLogic';

export default function ServicesAmenitiesPage() {
  const { tenant } = useOutletContext();
  const { state, saveService, deleteService } = useHotelSaaS();

  const services = state.services.filter((s) => s.tenantId === tenant.id);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: null,
    name: '',
    category: 'Laundry',
    price: 500,
    available: true,
    description: '',
  });

  const handleSave = (e) => {
    e.preventDefault();
    saveService(tenant.id, { ...form, price: Number(form.price) });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Guest Hospitality
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Guest Services &amp; Amenities
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Chauffeur airport transfers, laundry, concierge, events, and banquet hall add-ons.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({ id: null, name: '', category: 'Laundry', price: 500, available: true, description: '' });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Service
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {services.map((s) => (
          <div key={s.id} className="bg-white border border-[#E6E0D4] rounded-xl p-5 flex flex-col justify-between space-y-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-[#8A6A33]">{s.category}</span>
                <StatusBadge status={s.available ? 'Active' : 'Inactive'} />
              </div>
              <h2 className="font-serif text-lg font-medium text-[#1C1917]">{s.name}</h2>
              <p className="text-xs text-[#57534E] leading-relaxed">{s.description}</p>
            </div>
            <div className="pt-3 border-t border-[#F0ECE1] flex items-center justify-between">
              <span className="font-serif text-lg font-medium text-[#542B32] tabular-nums">{formatINR(s.price)}</span>
              <div className="space-x-1">
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...s });
                    setModalOpen(true);
                  }}
                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteService(s.id)}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Service' : 'Add Service'}>
        <form onSubmit={handleSave} className="space-y-4">
          <input type="text" required placeholder="Service Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="grid grid-cols-2 gap-4">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
              <option>Laundry</option>
              <option>Airport Transfer</option>
              <option>Concierge</option>
              <option>Events</option>
              <option>Banquet Hall</option>
            </select>
            <input type="number" required min={0} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          </div>
          <textarea rows={2} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} />
            <span>Available for Guest Booking</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
