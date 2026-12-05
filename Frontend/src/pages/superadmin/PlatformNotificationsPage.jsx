import React, { useState } from 'react';
import { Megaphone, Send, Bell } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';

export default function PlatformNotificationsPage() {
  const { state, sendPlatformAnnouncement } = useHotelSaaS();
  const [targetTenantId, setTargetTenantId] = useState('ALL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const platformAnnouncements = state.notifications.filter((n) => n.category === 'Platform');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    sendPlatformAnnouncement({ targetTenantId, title: title.trim(), message: message.trim() });
    setTitle('');
    setMessage('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Announcements &amp; Broadcasts</h1>
        <p className="text-sm text-slate-500">
          Dispatch GST updates, maintenance advisories, or feature notices directly to tenant admin consoles.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <Megaphone className="w-4 h-4 text-amber-600" />
            <span>Compose Announcement</span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Target Audience</label>
            <select
              value={targetTenantId}
              onChange={(e) => setTargetTenantId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            >
              <option value="ALL">All Hotel Tenants (Network-Wide)</option>
              {state.hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.city})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Announcement Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Festive Season Rate Parity Check"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Message Body</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write operational guidance or release notes..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Broadcast Notification
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Dispatched Broadcast History</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {platformAnnouncements.length} broadcasts
            </span>
          </div>

          <div className="space-y-3">
            {platformAnnouncements.map((n) => {
              const targetHotel = state.hotels.find((h) => h.id === n.tenantId);
              return (
                <div
                  key={n.id}
                  className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-amber-600" />
                      <span className="font-semibold text-sm text-slate-900">{n.title}</span>
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums">{n.createdAt}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <div className="text-[11px] font-medium text-slate-500">
                    Target: {n.tenantId === 'ALL' ? 'All Hotel Tenants' : targetHotel?.name || n.tenantId}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
