import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ExternalLink, Pencil, Eye } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { slugify, formatINR } from '../../utils/hotelLogic';

export default function TenantsPage() {
  const { state, createTenantHotel, updateTenantHotel } = useHotelSaaS();
  const [createOpen, setCreateOpen] = useState(false);
  const [editHotel, setEditHotel] = useState(null);
  const [viewHotel, setViewHotel] = useState(null);

  const [form, setForm] = useState({
    name: '',
    slug: '',
    city: '',
    state: 'Rajasthan',
    category: 'Heritage Palace',
    ownerName: '',
    ownerEmail: '',
    phone: '+91 11 4000 5000',
    startingPrice: 17500,
    planId: state.plans[1]?.id || 'plan-professional',
    billingCycle: 'Monthly',
    description: '',
  });

  const handleCreate = (e) => {
    e.preventDefault();
    const res = createTenantHotel(form);
    if (res.ok) {
      setCreateOpen(false);
      setForm({
        name: '',
        slug: '',
        city: '',
        state: 'Rajasthan',
        category: 'Heritage Palace',
        ownerName: '',
        ownerEmail: '',
        phone: '+91 11 4000 5000',
        startingPrice: 17500,
        planId: state.plans[1]?.id || 'plan-professional',
        billingCycle: 'Monthly',
        description: '',
      });
    }
  };

  const handleEditSave = (e) => {
    e.preventDefault();
    updateTenantHotel(editHotel.id, {
      name: editHotel.name,
      city: editHotel.city,
      ownerName: editHotel.ownerName,
      ownerEmail: editHotel.ownerEmail,
      startingPrice: Number(editHotel.startingPrice),
      status: editHotel.status,
    });
    setEditHotel(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hotels &amp; Tenant Management</h1>
          <p className="text-sm text-slate-500">
            Onboarding a hotel provisions its tenant, owner login, initial rooms, subscription, and live public website.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Onboard Hotel
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Hotel &amp; Slug</th>
                <th className="text-left px-5 py-3">Location</th>
                <th className="text-left px-5 py-3">Owner</th>
                <th className="text-left px-5 py-3">Plan</th>
                <th className="text-left px-5 py-3">Rooms</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.hotels.map((h) => {
                const plan = state.plans.find((p) => p.id === h.planId);
                const roomCount = state.rooms.filter((r) => r.tenantId === h.id && !r.archived).length;
                return (
                  <tr key={h.id}>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900">{h.name}</div>
                      <Link to={`/${h.slug}`} className="inline-flex items-center gap-1 text-xs font-mono text-amber-700 hover:underline">
                        /{h.slug} <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{h.city}, {h.state}</td>
                    <td className="px-5 py-3 text-xs">
                      <div className="font-medium text-slate-800">{h.ownerName}</div>
                      <div className="text-slate-500 font-mono">{h.ownerEmail}</div>
                    </td>
                    <td className="px-5 py-3 text-xs font-medium">{plan?.name}</td>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums">{roomCount}</td>
                    <td className="px-5 py-3"><StatusBadge status={h.status} /></td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      <button type="button" onClick={() => setViewHotel(h)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer" title="View">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => setEditHotel({ ...h })} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateTenantHotel(h.id, {
                            status: h.status === 'Active' ? 'Inactive' : 'Active',
                          })
                        }
                        className="px-2.5 py-1 text-xs border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                      >
                        {h.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboard Hotel Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Onboard New Hotel Tenant" size="lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Hotel Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value, slug: slugify(e.target.value) })}
                placeholder="e.g., Emerald Haveli Jodhpur"
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Public URL Slug *</label>
              <input
                type="text"
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })}
                placeholder="emerald-haveli-jodhpur"
                className="w-full px-3 py-2 text-sm border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">City *</label>
              <input type="text" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">State</label>
              <input type="text" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Owner Full Name *</label>
              <input type="text" required value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Owner Login Email *</label>
              <input type="email" required value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} placeholder="owner@hotel.demo" className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Subscription Plan *</label>
              <select value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
                {state.plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({formatINR(p.monthlyPrice)}/mo)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Starting Nightly Tariff (INR)</label>
              <input type="number" min={2000} value={form.startingPrice} onChange={(e) => setForm({ ...form, startingPrice: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Provision Hotel Tenant</button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal open={Boolean(editHotel)} onClose={() => setEditHotel(null)} title={`Edit ${editHotel?.name || ''}`}>
        {editHotel && (
          <form onSubmit={handleEditSave} className="space-y-4">
            <input type="text" required value={editHotel.name} onChange={(e) => setEditHotel({ ...editHotel, name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            <div className="grid grid-cols-2 gap-4">
              <input type="text" value={editHotel.city} onChange={(e) => setEditHotel({ ...editHotel, city: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              <input type="number" value={editHotel.startingPrice} onChange={(e) => setEditHotel({ ...editHotel, startingPrice: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              <input type="text" value={editHotel.ownerName} onChange={(e) => setEditHotel({ ...editHotel, ownerName: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              <input type="email" value={editHotel.ownerEmail} onChange={(e) => setEditHotel({ ...editHotel, ownerEmail: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditHotel(null)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
              <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>

      {/* View Modal */}
      <Modal open={Boolean(viewHotel)} onClose={() => setViewHotel(null)} title={viewHotel?.name || ''}>
        {viewHotel && (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Tenant ID</span><code className="font-mono text-xs">{viewHotel.id}</code></div>
            <div className="flex justify-between"><span className="text-slate-500">Public URL</span><Link to={`/${viewHotel.slug}`} className="text-amber-700 font-mono text-xs underline">/{viewHotel.slug}</Link></div>
            <div className="flex justify-between"><span className="text-slate-500">Owner</span><span>{viewHotel.ownerName} ({viewHotel.ownerEmail})</span></div>
            <div className="flex justify-between"><span className="text-slate-500">GSTIN</span><span className="font-mono text-xs">{viewHotel.gstin}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Status</span><StatusBadge status={viewHotel.status} /></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
