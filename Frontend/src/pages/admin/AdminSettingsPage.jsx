import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { ConfirmDialog } from '../../components/common/Modal';

export default function AdminSettingsPage() {
  const { tenant } = useOutletContext();
  const { updateHotelProfile, resetDemoData, showToast } = useHotelSaaS();

  const [tab, setTab] = useState('general');
  const [confirmReset, setConfirmReset] = useState(false);

  const [settings, setSettings] = useState({
    currency: tenant.settings?.currency || 'INR',
    gstRate: tenant.settings?.gstRate ?? 12,
    autoAssignRooms: tenant.settings?.autoAssignRooms ?? true,
    requireAdvancePercent: tenant.settings?.requireAdvancePercent ?? 25,
    invoicePrefix: tenant.settings?.invoicePrefix || 'INV',
    cancellationPolicy: tenant.policies?.cancellation || '',
  });

  const handleSave = (e) => {
    e.preventDefault();
    updateHotelProfile(tenant.id, {
      settings: {
        currency: settings.currency,
        gstRate: Number(settings.gstRate),
        autoAssignRooms: settings.autoAssignRooms,
        requireAdvancePercent: Number(settings.requireAdvancePercent),
        invoicePrefix: settings.invoicePrefix,
      },
      policies: {
        ...tenant.policies,
        cancellation: settings.cancellationPolicy,
      },
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Configuration &amp; Defaults
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Property Settings
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Tax/GST rates, booking rules, invoice numbering, and security preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#E6E0D4] bg-white rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'general', label: 'General & Tax' },
          { id: 'booking', label: 'Booking & Cancellation' },
          { id: 'invoice', label: 'Invoices & Alerts' },
          { id: 'permissions', label: 'Roles & Security' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              tab === t.id ? 'bg-[#542B32] text-white border-[#542B32]' : 'bg-white text-[#57534E] border-[#E6E0D4] hover:text-[#1C1917]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        {tab === 'general' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Default Currency</label>
              <select value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Default GST Rate (%)</label>
              <input type="number" min={0} max={28} value={settings.gstRate} onChange={(e) => setSettings({ ...settings, gstRate: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
          </div>
        )}

        {tab === 'booking' && (
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={settings.autoAssignRooms} onChange={(e) => setSettings({ ...settings, autoAssignRooms: e.target.checked })} />
              <span>Automatically assign available rooms on online booking confirmation</span>
            </label>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Minimum Advance Deposit (%)</label>
              <input type="number" min={0} max={100} value={settings.requireAdvancePercent} onChange={(e) => setSettings({ ...settings, requireAdvancePercent: e.target.value })} className="w-full max-w-xs px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Standard Cancellation Policy</label>
              <textarea rows={2} value={settings.cancellationPolicy} onChange={(e) => setSettings({ ...settings, cancellationPolicy: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
          </div>
        )}

        {tab === 'invoice' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Invoice Prefix</label>
              <input type="text" value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} className="w-full max-w-xs px-3 py-2 text-sm border rounded-lg font-mono" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" defaultChecked />
              <span>Email confirmation &amp; GST invoice automatically on payment completion</span>
            </label>
          </div>
        )}

        {tab === 'permissions' && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between">
              <span>Hotel Owner</span>
              <span className="text-xs font-mono text-emerald-700">Full Property + CMS + Finance</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between">
              <span>Receptionist</span>
              <span className="text-xs font-mono text-slate-600">Front Desk, Reservations, Guests</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between">
              <span>Housekeeping</span>
              <span className="text-xs font-mono text-slate-600">Cleaning Tasks, Room Status, Maintenance</span>
            </div>
            <button
              type="button"
              onClick={() => showToast('Two-factor authentication policy enforced for all staff.')}
              className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Enforce 2FA Policy (Simulated)
            </button>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button type="submit" className="px-6 py-2.5 bg-[#542B32] hover:bg-[#3F1F25] text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm">
            Save Settings
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetDemoData}
        title="Reset Demo Data?"
        message="All changes across the Customer Website, Hotel Admin, and Super Admin will be restored to initial demo state."
        confirmLabel="Reset Everything"
      />
    </div>
  );
}
