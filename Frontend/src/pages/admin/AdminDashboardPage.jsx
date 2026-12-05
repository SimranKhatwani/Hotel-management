import React, { useState, useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  BedDouble,
  DoorOpen,
  UserCheck,
  LogOut,
  CalendarCheck2,
  IndianRupee,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { TODAY, addDays, formatINR } from '../../utils/hotelLogic';

export default function AdminDashboardPage() {
  const { tenant } = useOutletContext();
  const { state } = useHotelSaaS();
  const [dateFilter, setDateFilter] = useState('30d');
  const [customStart, setCustomStart] = useState(addDays(TODAY, -30));
  const [customEnd, setCustomEnd] = useState(TODAY);

  const tenantRooms = state.rooms.filter((r) => r.tenantId === tenant.id && !r.archived);
  const tenantBookingsAll = state.bookings.filter((b) => b.tenantId === tenant.id);
  const tenantPaymentsAll = state.payments.filter((p) => p.tenantId === tenant.id);

  const rangeBounds = useMemo(() => {
    if (dateFilter === 'today') return { start: TODAY, end: TODAY };
    if (dateFilter === '7d') return { start: addDays(TODAY, -7), end: addDays(TODAY, 7) };
    if (dateFilter === 'month') return { start: `${TODAY.slice(0, 7)}-01`, end: addDays(TODAY, 30) };
    if (dateFilter === 'custom') return { start: customStart, end: customEnd };
    return { start: addDays(TODAY, -30), end: addDays(TODAY, 30) };
  }, [dateFilter, customStart, customEnd]);

  const filteredBookings = useMemo(() => {
    return tenantBookingsAll.filter(
      (b) => b.checkIn >= rangeBounds.start && b.checkIn <= rangeBounds.end
    );
  }, [tenantBookingsAll, rangeBounds]);

  const totalRooms = tenantRooms.length;
  const availableRooms = tenantRooms.filter((r) => r.status === 'Available').length;
  const occupiedRooms = tenantRooms.filter((r) => r.status === 'Occupied').length;
  const todaysCheckIns = tenantBookingsAll.filter(
    (b) => b.checkIn === TODAY && ['Confirmed', 'Pending'].includes(b.status)
  );
  const todaysCheckOuts = tenantBookingsAll.filter(
    (b) => b.checkOut === TODAY && b.status === 'Checked-in'
  );

  const totalRevenue = filteredBookings
    .filter((b) => b.status !== 'Cancelled')
    .reduce((sum, b) => sum + Number(b.paidAmount || 0), 0);

  const pendingPaymentsAmount = tenantBookingsAll
    .filter((b) => b.status !== 'Cancelled' && b.paidAmount < b.pricing.totalAmount)
    .reduce((sum, b) => sum + (b.pricing.totalAmount - (b.paidAmount || 0)), 0);

  const cancelledCount = filteredBookings.filter((b) => b.status === 'Cancelled').length;

  // Derived daily revenue & booking trend chart (last 7 days + next 3 days)
  const trendData = useMemo(() => {
    const days = [];
    for (let i = -6; i <= 3; i++) {
      const d = addDays(TODAY, i);
      const dayBookings = tenantBookingsAll.filter(
        (b) => b.checkIn <= d && b.checkOut > d && b.status !== 'Cancelled'
      );
      const dayRev = dayBookings.reduce(
        (s, b) => s + Math.round((b.pricing.totalAmount || 0) / Math.max(1, b.nights)),
        0
      );
      const occPct = totalRooms > 0 ? Math.min(100, Math.round((dayBookings.length / totalRooms) * 100)) : 0;
      days.push({
        date: d.slice(5),
        revenue: dayRev,
        bookings: dayBookings.length,
        occupancy: occPct,
      });
    }
    return days;
  }, [tenantBookingsAll, totalRooms]);

  const statusBreakdown = useMemo(() => {
    const statuses = ['Available', 'Occupied', 'Reserved', 'Cleaning', 'Under Maintenance', 'Out of Service'];
    return statuses.map((s) => ({
      status: s,
      count: tenantRooms.filter((r) => r.status === s).length,
    }));
  }, [tenantRooms]);

  const kpis = [
    { label: 'Total Rooms', value: totalRooms, icon: BedDouble },
    { label: 'Available Rooms', value: availableRooms, icon: DoorOpen },
    { label: 'Occupied Rooms', value: occupiedRooms, icon: UserCheck },
    { label: "Today's Check-ins", value: todaysCheckIns.length, icon: CalendarCheck2 },
    { label: "Today's Check-outs", value: todaysCheckOuts.length, icon: LogOut },
    { label: 'Bookings (Range)', value: filteredBookings.length, icon: CalendarCheck2 },
    { label: 'Collected Revenue', value: formatINR(totalRevenue), icon: IndianRupee },
    { label: 'Pending Dues', value: formatINR(pendingPaymentsAmount), icon: Clock },
  ];

  return (
    <div className="space-y-8">
      {/* Header + Date Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[#8A6A33]">
            Executive Overview
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917]">
            Property Operations Dashboard
          </h1>
          <p className="text-sm text-[#6B655C]">
            Live metrics derived from {tenant.name} reservations, rooms, and folio ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-white border border-[#E6E0D4] rounded-xl p-1.5">
          {[
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'month', label: 'This Month' },
            { id: 'custom', label: 'Custom' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setDateFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                dateFilter === f.id
                  ? 'bg-[#542B32] text-white'
                  : 'text-[#57534E] hover:bg-[#F5F2EB]'
              }`}
            >
              {f.label}
            </button>
          ))}
          {dateFilter === 'custom' && (
            <div className="flex items-center gap-1.5 pl-1">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1 text-xs bg-[#FAF8F4] border border-[#DED8CE] rounded-md"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1 text-xs bg-[#FAF8F4] border border-[#DED8CE] rounded-md"
              />
            </div>
          )}
        </div>
      </div>

      {/* 8 Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#6B655C]">
                <span>{kpi.label}</span>
                <div className="p-1.5 rounded-lg bg-[#FAF4EB] text-[#8A6A33]">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 font-serif text-2xl sm:text-[26px] font-medium text-[#1C1917] tabular-nums">
                {kpi.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-medium text-[#1C1917]">Daily Revenue Analytics</h2>
              <p className="text-xs text-[#6B655C]">Pro-rata room &amp; folio revenue across active stays</p>
            </div>
            <span className="text-xs font-mono text-[#78716C]">INR</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B655C' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6B655C' }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="revenue" fill="#542B32" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-medium text-[#1C1917]">Occupancy Rate &amp; Trends</h2>
              <p className="text-xs text-[#6B655C]">
                Cancellations in range: <strong className="tabular-nums text-[#1C1917]">{cancelledCount}</strong>
              </p>
            </div>
            <span className="text-xs font-mono text-[#78716C]">% OCC</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B655C' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#6B655C' }} />
                <Tooltip formatter={(v) => `${v}%`} />
                <Line type="monotone" dataKey="occupancy" stroke="#B6914F" strokeWidth={2.5} dot={{ r: 3, fill: '#542B32' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Room Availability Overview + Arrivals/Departures */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Room Status Breakdown</h2>
            <Link to="/admin/rooms" className="text-xs font-semibold text-[#542B32] hover:underline">
              Manage Rooms
            </Link>
          </div>
          <div className="space-y-3">
            {statusBreakdown.map((item) => (
              <div key={item.status} className="flex items-center justify-between text-sm">
                <StatusBadge status={item.status} />
                <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Today’s Arrivals</h2>
            <Link to="/admin/front-desk" className="text-xs font-semibold text-[#542B32] hover:underline inline-flex items-center gap-1">
              Front Desk <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {todaysCheckIns.length === 0 ? (
            <p className="text-xs text-[#6B655C]">All today’s arrivals have checked in.</p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {todaysCheckIns.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium text-[#1C1917]">{b.guestName}</div>
                    <div className="text-xs text-[#6B655C]">
                      {b.categoryName} · Room {b.roomNumbers.join(', ')}
                    </div>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Today’s Departures</h2>
            <Link to="/admin/front-desk" className="text-xs font-semibold text-[#542B32] hover:underline inline-flex items-center gap-1">
              Check-out <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {todaysCheckOuts.length === 0 ? (
            <p className="text-xs text-[#6B655C]">No pending departures remaining today.</p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {todaysCheckOuts.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium text-[#1C1917]">{b.guestName}</div>
                    <div className="text-xs text-[#6B655C]">
                      Room {b.roomNumbers.join(', ')} · Bal {formatINR(Math.max(0, b.pricing.totalAmount - b.paidAmount))}
                    </div>
                  </div>
                  <StatusBadge status={b.paymentStatus} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Bookings & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 bg-[#FAF8F4] border-b border-[#E6E0D4] flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Recent Reservations</h2>
            <Link to="/admin/reservations" className="text-xs font-semibold text-[#542B32] hover:underline">
              Manage All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-xs text-[#6B655C] border-b border-[#EFECE4]">
                <tr>
                  <th className="text-left px-4 py-2.5">ID</th>
                  <th className="text-left px-4 py-2.5">Guest</th>
                  <th className="text-left px-4 py-2.5">Dates</th>
                  <th className="text-left px-4 py-2.5">Status</th>
                  <th className="text-right px-4 py-2.5">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {tenantBookingsAll.slice(0, 5).map((b) => (
                  <tr key={b.id} className="hover:bg-[#FDFBF7]">
                    <td className="px-4 py-2.5 font-mono text-xs text-[#542B32] font-semibold">{b.id}</td>
                    <td className="px-4 py-2.5 font-medium text-[#1C1917]">{b.guestName}</td>
                    <td className="px-4 py-2.5 text-xs text-[#6B655C] tabular-nums">{b.checkIn}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {formatINR(b.pricing.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 bg-[#FAF8F4] border-b border-[#E6E0D4] flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-[#1C1917]">Recent Transactions</h2>
            <Link to="/admin/payments" className="text-xs font-semibold text-[#542B32] hover:underline">
              Ledger
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-xs text-[#6B655C] border-b border-[#EFECE4]">
                <tr>
                  <th className="text-left px-4 py-2.5">Ref</th>
                  <th className="text-left px-4 py-2.5">Guest</th>
                  <th className="text-left px-4 py-2.5">Method</th>
                  <th className="text-left px-4 py-2.5">Status</th>
                  <th className="text-right px-4 py-2.5">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {tenantPaymentsAll.slice(0, 5).map((p) => (
                  <tr key={p.id} className="hover:bg-[#FDFBF7]">
                    <td className="px-4 py-2.5 font-mono text-xs text-[#542B32] font-semibold">{p.id}</td>
                    <td className="px-4 py-2.5 font-medium text-[#1C1917]">{p.guestName}</td>
                    <td className="px-4 py-2.5 text-xs text-[#6B655C]">{p.method}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
