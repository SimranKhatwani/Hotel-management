import React, { useState } from 'react';
import { Save, RotateCcw } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { ConfirmDialog } from '../../components/common/Modal';

export default function PlatformSettingsPage() {
  const { state, updatePlatformSettings, resetDemoData } = useHotelSaaS();
  const [form, setForm] = useState({ ...state.platformSettings });
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    updatePlatformSettings({
      ...form,
      defaultGstRate: Number(form.defaultGstRate),
      sessionTimeoutMinutes: Number(form.sessionTimeoutMinutes),
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Settings</h1>
        <p className="text-sm text-slate-500">
          Global SaaS branding, tax defaults, onboarding governance, and demo state reset.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Platform Brand Name</label>
            <input
              type="text"
              required
              value={form.brandName}
              onChange={(e) => setForm({ ...form, brandName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Enterprise Support Email</label>
            <input
              type="email"
              required
              value={form.supportEmail}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Default Currency</label>
            <select
              value={form.defaultCurrency}
              onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Default Luxury GST Rate (%)</label>
            <input
              type="number"
              min={0}
              max={28}
              value={form.defaultGstRate}
              onChange={(e) => setForm({ ...form, defaultGstRate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Admin Session Timeout (mins)</label>
            <input
              type="number"
              min={15}
              max={480}
              value={form.sessionTimeoutMinutes}
              onChange={(e) => setForm({ ...form, sessionTimeoutMinutes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100">
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.allowSelfOnboarding}
              onChange={(e) => setForm({ ...form, allowSelfOnboarding: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span>Allow Self-Service Hotel Tenant Onboarding Applications</span>
          </label>
          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span>Platform Maintenance Advisory Mode</span>
          </label>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All Demo Data
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetDemoData}
        title="Restore Entire Platform Demo Dataset?"
        message="This resets all tenants, rooms, reservations, billing records, CMS customizations, and audit logs to initial seed values."
        confirmLabel="Reset Platform Data"
      />
    </div>
  );
}
