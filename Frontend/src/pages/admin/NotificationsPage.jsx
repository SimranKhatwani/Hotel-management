import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';

export default function NotificationsPage() {
  const { tenant } = useOutletContext();
  const { state, markNotificationRead, markAllNotificationsRead } = useHotelSaaS();
  const [catFilter, setCatFilter] = useState('ALL');

  const items = state.notifications.filter(
    (n) => (n.tenantId === tenant.id || n.tenantId === 'ALL') && (catFilter === 'ALL' || n.category === catFilter)
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Operational Feed
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Notification Center
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Real-time alerts for bookings, payments, housekeeping, and platform notices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => markAllNotificationsRead(tenant.id)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white border border-[#E6E0D4] rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" /> Mark All Read
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {['ALL', 'Booking', 'Front Desk', 'Housekeeping', 'Payment', 'Cancellation', 'Platform'].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              catFilter === c ? 'bg-[#542B32] text-white border-[#542B32]' : 'bg-white text-[#57534E] border-[#E6E0D4] hover:text-[#1C1917]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl divide-y divide-[#F0ECE1] shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No notifications in this category.</div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              onClick={() => markNotificationRead(n.id)}
              className={`p-4 flex items-start justify-between gap-4 cursor-pointer hover:bg-slate-50 ${
                n.read ? 'opacity-70' : 'bg-amber-50/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell className={`w-4 h-4 mt-1 ${n.read ? 'text-slate-400' : 'text-amber-600'}`} />
                <div>
                  <div className="text-xs font-semibold text-slate-500">
                    {n.category} · <span className="tabular-nums">{n.createdAt}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                </div>
              </div>
              {!n.read && (
                <span className="text-[11px] font-semibold text-amber-700 whitespace-nowrap">Unread</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
