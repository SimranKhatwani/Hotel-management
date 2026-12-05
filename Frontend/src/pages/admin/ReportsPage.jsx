import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import { TODAY, addDays, exportToCSV, formatINR } from '../../utils/hotelLogic';

const REPORT_TABS = [
  { id: 'revenue', label: 'Revenue Report' },
  { id: 'occupancy', label: 'Occupancy Report' },
  { id: 'booking', label: 'Booking Report' },
  { id: 'cancellation', label: 'Cancellation Report' },
  { id: 'roomPerf', label: 'Room Performance' },
  { id: 'guest', label: 'Guest Report' },
  { id: 'payment', label: 'Payment Report' },
  { id: 'dues', label: 'Outstanding Dues' },
  { id: 'gst', label: 'GST Report' },
  { id: 'housekeeping', label: 'Housekeeping Report' },
];

export default function ReportsPage() {
  const { tenant, plan } = useOutletContext();
  const { state, hasPlanFeature, showToast } = useHotelSaaS();

  const allowed = hasPlanFeature(tenant.id, 'advancedReports');
  const [activeTab, setActiveTab] = useState('revenue');
  const [startDate, setStartDate] = useState(addDays(TODAY, -30));
  const [endDate, setEndDate] = useState(addDays(TODAY, 30));

  const bookings = state.bookings.filter(
    (b) => b.tenantId === tenant.id && b.checkIn >= startDate && b.checkIn <= endDate
  );
  const categories = state.roomCategories.filter((c) => c.tenantId === tenant.id);
  const rooms = state.rooms.filter((r) => r.tenantId === tenant.id && !r.archived);
  const guests = state.guests.filter((g) => g.tenantId === tenant.id && !g.archived);
  const payments = state.payments.filter(
    (p) => p.tenantId === tenant.id && p.date >= startDate && p.date <= endDate
  );
  const hkTasks = state.housekeepingTasks.filter((t) => t.tenantId === tenant.id);

  const reportRows = useMemo(() => {
    switch (activeTab) {
      case 'revenue':
        return bookings
          .filter((b) => b.status !== 'Cancelled')
          .map((b) => ({
            BookingID: b.id,
            Guest: b.guestName,
            Category: b.categoryName,
            CheckIn: b.checkIn,
            TaxableINR: b.pricing.taxableAmount,
            GST_INR: b.pricing.gstAmount,
            TotalINR: b.pricing.totalAmount,
            PaidINR: b.paidAmount,
          }));
      case 'occupancy':
        return categories.map((c) => {
          const catRooms = rooms.filter((r) => r.categoryId === c.id);
          const occ = catRooms.filter((r) => r.status === 'Occupied' || r.status === 'Reserved').length;
          return {
            Category: c.name,
            TotalRooms: catRooms.length,
            OccupiedOrReserved: occ,
            Available: catRooms.filter((r) => r.status === 'Available').length,
            OccupancyPct: catRooms.length ? `${Math.round((occ / catRooms.length) * 100)}%` : '0%',
          };
        });
      case 'booking':
        return bookings.map((b) => ({
          BookingID: b.id,
          Source: b.source,
          Guest: b.guestName,
          CheckIn: b.checkIn,
          CheckOut: b.checkOut,
          Nights: b.nights,
          Status: b.status,
          TotalINR: b.pricing.totalAmount,
        }));
      case 'cancellation':
        return bookings
          .filter((b) => b.status === 'Cancelled')
          .map((b) => ({
            BookingID: b.id,
            Guest: b.guestName,
            Category: b.categoryName,
            CheckIn: b.checkIn,
            ValueINR: b.pricing.totalAmount,
            PaymentStatus: b.paymentStatus,
            Notes: b.notes,
          }));
      case 'roomPerf':
        return categories.map((c) => {
          const catBookings = bookings.filter((b) => b.categoryId === c.id && b.status !== 'Cancelled');
          const rev = catBookings.reduce((s, b) => s + b.pricing.totalAmount, 0);
          return {
            Category: c.name,
            Bookings: catBookings.length,
            RoomNights: catBookings.reduce((s, b) => s + b.nights * b.roomCount, 0),
            RevenueINR: rev,
          };
        });
      case 'guest':
        return guests.map((g) => {
          const gb = state.bookings.filter((b) => b.guestId === g.id && b.status !== 'Cancelled');
          return {
            Guest: g.name,
            Email: g.email,
            City: g.city,
            VIP: g.vip ? 'Yes' : 'No',
            Stays: gb.length,
            TotalSpendINR: gb.reduce((s, b) => s + (b.paidAmount || 0), 0),
          };
        });
      case 'payment':
        return payments.map((p) => ({
          PaymentID: p.id,
          BookingID: p.bookingId,
          Guest: p.guestName,
          Method: p.method,
          Date: p.date,
          Status: p.status,
          AmountINR: p.amount,
        }));
      case 'dues':
        return state.bookings
          .filter((b) => b.tenantId === tenant.id && b.status !== 'Cancelled' && b.paidAmount < b.pricing.totalAmount)
          .map((b) => ({
            BookingID: b.id,
            Guest: b.guestName,
            Status: b.status,
            TotalINR: b.pricing.totalAmount,
            PaidINR: b.paidAmount,
            DueINR: b.pricing.totalAmount - b.paidAmount,
          }));
      case 'gst':
        return bookings
          .filter((b) => b.status !== 'Cancelled')
          .map((b) => ({
            InvoiceRef: `${tenant.settings?.invoicePrefix || 'INV'}-${b.id}`,
            GSTIN: tenant.gstin,
            Guest: b.guestName,
            TaxableINR: b.pricing.taxableAmount,
            GSTRate: `${b.pricing.gstRate}%`,
            CGST_INR: Math.round(b.pricing.gstAmount / 2),
            SGST_INR: Math.round(b.pricing.gstAmount / 2),
            TotalGST_INR: b.pricing.gstAmount,
          }));
      case 'housekeeping':
        return hkTasks.map((t) => ({
          TaskID: t.id,
          Room: t.roomNumber,
          Type: t.taskType,
          Priority: t.priority,
          AssignedTo: t.assignedTo || 'Unassigned',
          Status: t.status,
          Inspection: t.inspectionStatus,
        }));
      default:
        return [];
    }
  }, [activeTab, bookings, categories, rooms, guests, payments, hkTasks, state.bookings, tenant]);

  if (!allowed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h1 className="text-xl font-bold">Advanced Reports Locked</h1>
        <p className="text-sm text-slate-500">
          Your <strong>{plan?.name}</strong> plan does not include GST &amp; analytics exports.
        </p>
      </div>
    );
  }

  const headers = reportRows.length > 0 ? Object.keys(reportRows[0]) : [];
  const chartData = categories.map((c) => ({
    name: c.name,
    revenue: bookings
      .filter((b) => b.categoryId === c.id && b.status !== 'Cancelled')
      .reduce((s, b) => s + b.pricing.totalAmount, 0),
  }));

  const handleExport = () => {
    if (reportRows.length === 0) {
      showToast('No records available to export for this filter.', 'error');
      return;
    }
    exportToCSV(`${tenant.slug}-${activeTab}-report.csv`, reportRows);
    showToast(`Exported ${reportRows.length} rows to CSV.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Executive Intelligence
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Financial, occupancy, GST tax, and operational exports for {tenant.name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-1.5 text-xs bg-white border border-[#E6E0D4] rounded-lg" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-1.5 text-xs bg-white border border-[#E6E0D4] rounded-lg" />
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              activeTab === t.id ? 'bg-[#542B32] text-white border-[#542B32]' : 'bg-white text-[#57534E] border-[#E6E0D4] hover:text-[#1C1917]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Category Revenue Visual */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="font-serif text-base font-medium text-[#1C1917] mb-3">Revenue by Suite Category</div>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#78716C' }} />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#542B32" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Dynamic Report Table */}
      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        <div className="overflow-x-auto">
          {reportRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#78716C]">
              No records match the selected date window for this report.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                <tr>
                  {headers.map((h) => (
                    <th key={h} className="text-left px-4 py-3 whitespace-nowrap font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE1]">
                {reportRows.map((row, idx) => (
                  <tr key={idx}>
                    {headers.map((h) => (
                      <td key={h} className="px-4 py-2.5 text-xs tabular-nums whitespace-nowrap">
                        {h.endsWith('INR') ? formatINR(row[h]) : String(row[h])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
