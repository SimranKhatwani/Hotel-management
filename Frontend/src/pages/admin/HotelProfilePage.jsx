import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { sanitizeMobileNumber } from '../../utils/mobileNumber';

export default function HotelProfilePage() {
  const { tenant } = useOutletContext();
  const { updateHotelProfile } = useHotelSaaS();

  const [form, setForm] = useState({
    name: tenant.name,
    category: tenant.category,
    phone: sanitizeMobileNumber(tenant.phone),
    email: tenant.email,
    address: tenant.address,
    city: tenant.city,
    state: tenant.state,
    gstin: tenant.gstin,
    gstRate: tenant.settings?.gstRate ?? 12,
    checkInTime: tenant.checkInTime,
    checkOutTime: tenant.checkOutTime,
    roomServiceEnabled: tenant.settings?.roomServiceSettings?.enabled !== false,
    roomServiceStartTime: tenant.settings?.roomServiceSettings?.startTime || '00:00',
    roomServiceEndTime: tenant.settings?.roomServiceSettings?.endTime || '23:59',
    roomServiceMinOrderAmount: tenant.settings?.roomServiceSettings?.minOrderAmount ?? 0,
    roomServiceServiceChargeRate: tenant.settings?.roomServiceSettings?.serviceChargeRate ?? 0,
    description: tenant.description,
    logoUrl: tenant.logoUrl || '',
    logoText: tenant.logoText || '',
    cancellationPolicy: tenant.policies?.cancellation || '',
    childrenPolicy: tenant.policies?.children || '',
    instagram: tenant.socialLinks?.instagram || '',
    facebook: tenant.socialLinks?.facebook || '',
  });

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, logoUrl: String(reader.result) }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateHotelProfile(tenant.id, {
      name: form.name,
      category: form.category,
      phone: sanitizeMobileNumber(form.phone),
      email: form.email,
      address: form.address,
      city: form.city,
      state: form.state,
      gstin: form.gstin,
      gstRate: form.gstRate !== '' ? Number(form.gstRate) : 12,
      checkInTime: form.checkInTime,
      checkOutTime: form.checkOutTime,
      roomServiceSettings: {
        enabled: Boolean(form.roomServiceEnabled),
        startTime: form.roomServiceStartTime || '00:00',
        endTime: form.roomServiceEndTime || '23:59',
        minOrderAmount: Number(form.roomServiceMinOrderAmount || 0),
        serviceChargeRate: Number(form.roomServiceServiceChargeRate || 0),
      },
      description: form.description,
      logoUrl: form.logoUrl,
      logoText: form.logoText,
      policies: {
        ...tenant.policies,
        cancellation: form.cancellationPolicy,
        children: form.childrenPolicy,
      },
      socialLinks: {
        instagram: form.instagram,
        facebook: form.facebook,
      },
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
          Flagship Property
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
          Hotel Profile &amp; Policies
        </h1>
        <p className="text-sm text-[#57534E] mt-1">
          Updates here immediately reflect on guest invoices and your public palace website.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-6 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6 pb-6 border-b border-[#E6E0D4]">
          <div className="w-20 h-20 rounded-xl border border-[#E6E0D4] bg-[#FAF8F4] flex items-center justify-center overflow-hidden shrink-0">
            {form.logoUrl ? (
              <img src={form.logoUrl} alt="Logo preview" className="w-full h-full object-contain p-1" />
            ) : (
              <span className="font-serif text-xl font-bold text-[#542B32]">{form.logoText}</span>
            )}
          </div>
          <div className="space-y-2">
            <div className="text-sm font-semibold text-[#1C1917]">Property Logo</div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Logo (Local Preview)
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {form.logoUrl && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, logoUrl: '' })}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Remove Logo
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Hotel Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
            <input
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
              title="Enter exactly 10 digits"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: sanitizeMobileNumber(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Concierge Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Street Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GSTIN</label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GST Rate (%)</label>
              <input
                type="number"
                min={0}
                max={28}
                step="0.5"
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Check-in</label>
              <input
                type="time"
                value={form.checkInTime}
                onChange={(e) => setForm({ ...form, checkInTime: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Check-out</label>
              <input
                type="time"
                value={form.checkOutTime}
                onChange={(e) => setForm({ ...form, checkOutTime: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E6E0D4] bg-[#FAF8F4] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A6A33]">
                In-Suite Dining Configuration
              </div>
              <div className="text-sm font-semibold text-[#1C1917]">Room Service Settings</div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={form.roomServiceEnabled}
                onChange={(e) => setForm({ ...form, roomServiceEnabled: e.target.checked })}
              />
              Enable Room Service for Checked-In Guests
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hours Start</label>
              <input
                type="time"
                value={form.roomServiceStartTime}
                onChange={(e) => setForm({ ...form, roomServiceStartTime: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hours End</label>
              <input
                type="time"
                value={form.roomServiceEndTime}
                onChange={(e) => setForm({ ...form, roomServiceEndTime: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Min Order (₹)</label>
              <input
                type="number"
                min={0}
                value={form.roomServiceMinOrderAmount}
                onChange={(e) => setForm({ ...form, roomServiceMinOrderAmount: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Service Charge (%)</label>
              <input
                type="number"
                min={0}
                max={30}
                step="0.5"
                value={form.roomServiceServiceChargeRate}
                onChange={(e) => setForm({ ...form, roomServiceServiceChargeRate: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Property Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Cancellation Policy</label>
            <textarea
              rows={2}
              value={form.cancellationPolicy}
              onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Children Policy</label>
            <textarea
              rows={2}
              value={form.childrenPolicy}
              onChange={(e) => setForm({ ...form, childrenPolicy: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-6 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm"
          >
            Save Hotel Profile
          </button>
        </div>
      </form>
    </div>
  );
}
