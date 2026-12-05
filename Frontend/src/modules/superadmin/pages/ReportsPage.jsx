import React, { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw, Loader2 } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  exportReportCsv,
  fetchBookingsReport,
  fetchDashboardReport,
  fetchGstReport,
  fetchOccupancyReport,
  fetchPaymentsReport,
  fetchRevenueReport,
  listTenants,
} from '../services/superAdminApi';
import { extractApiErrorMessage } from '../services/apiClient';
import {
  PageErrorState,
  PageLoadingState,
  formatCurrencyINR,
} from '../components/SuperAdminComponents';

const REPORT_TABS = [
  { id: 'overview', label: 'Platform Summary' },
  { id: 'revenue', label: 'Revenue Report', exportType: 'revenue' },
  { id: 'occupancy', label: 'Occupancy Report', exportType: 'occupancy' },
  { id: 'bookings', label: 'Bookings Report', exportType: 'bookings' },
  { id: 'payments', label: 'Payments Report', exportType: 'payments' },
  { id: 'gst', label: 'GST Report' },
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [tenants, setTenants] = useState([]);
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const [reports, setReports] = useState({
    overview: null,
    revenue: null,
    occupancy: null,
    bookings: null,
    payments: null,
    gst: null,
  });

  useEffect(() => {
    listTenants({ limit: 100 })
      .then((res) => setTenants(res?.tenants || []))
      .catch(() => {});
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const baseParams = {};
      if (selectedTenantId) baseParams.tenantId = selectedTenantId;
      const dateParams = { ...baseParams };
      if (fromDate) dateParams.fromDate = fromDate;
      if (toDate) dateParams.toDate = toDate;

      const [overview, revenue, occupancy, bookings, payments, gst] = await Promise.all([
        fetchDashboardReport(baseParams),
        fetchRevenueReport(dateParams),
        fetchOccupancyReport(baseParams),
        fetchBookingsReport(dateParams),
        fetchPaymentsReport(dateParams),
        fetchGstReport(dateParams),
      ]);

      setReports({ overview, revenue, occupancy, bookings, payments, gst });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load platform reports.'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportCsv = async (type) => {
    setExporting(true);
    try {
      const params = { type };
      if (selectedTenantId) params.tenantId = selectedTenantId;
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;

      const blob = await exportReportCsv(params);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${type}-report.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to export report CSV.'));
    } finally {
      setExporting(false);
    }
  };

  const currentTabConfig = REPORT_TABS.find((t) => t.id === activeTab);

  if (loading) {
    return <PageLoadingState label="Aggregating Platform Reports..." />;
  }

  if (error) {
    return <PageErrorState message={error} onRetry={loadReports} />;
  }

  const revenueChartData = (reports.revenue?.byMonth || []).map((row) => ({
    label: `${MONTH_NAMES[(row._id?.month || 1) - 1] || row._id?.month} ${row._id?.year || ''}`.trim(),
    netRevenue: Number(row.netRevenue || 0),
    grossAmount: Number(row.grossAmount || 0),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-medium text-[#1C1917]">Platform Reports</h1>
          <p className="text-sm text-[#57534E]">
            Live financial, occupancy, booking, payment, and GST analytics across tenants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedTenantId}
            onChange={(e) => setSelectedTenantId(e.target.value)}
            className="px-3 py-2 text-xs border border-[#DED8CE] rounded-lg bg-white"
            aria-label="Filter by tenant"
          >
            <option value="">All Platform Tenants</option>
            {tenants.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name} ({t.code})
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="px-2.5 py-2 text-xs border border-[#DED8CE] rounded-lg bg-white"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="px-2.5 py-2 text-xs border border-[#DED8CE] rounded-lg bg-white"
          />

          <button
            type="button"
            onClick={loadReports}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#44403C] bg-white border border-[#DED8CE] hover:bg-[#FAF8F4] rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>

          {currentTabConfig?.exportType && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExportCsv(currentTabConfig.exportType)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#542B32] hover:bg-[#3F1F25] rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E6E0D4] pb-3">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-[#181512] text-white'
                : 'bg-white text-[#57534E] border border-[#E6E0D4] hover:bg-[#FAF8F4]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">Gross Collected</div>
              <div className="font-serif text-2xl font-medium mt-1 tabular-nums">
                {formatCurrencyINR(reports.overview?.revenue?.grossCollected || 0)}
              </div>
            </div>
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">Total Refunded</div>
              <div className="font-serif text-2xl font-medium mt-1 tabular-nums">
                {formatCurrencyINR(reports.overview?.revenue?.totalRefunded || 0)}
              </div>
            </div>
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">Net Revenue</div>
              <div className="font-serif text-2xl font-medium mt-1 tabular-nums">
                {formatCurrencyINR(reports.overview?.revenue?.netRevenue || 0)}
              </div>
            </div>
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">Outstanding Folio Dues</div>
              <div className="font-serif text-2xl font-medium mt-1 tabular-nums">
                {formatCurrencyINR(reports.overview?.outstandingDues?.totalOutstanding || 0)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 space-y-3">
              <h2 className="font-serif text-lg font-medium">Bookings by Status</h2>
              <div className="divide-y divide-[#EFECE4]">
                {(reports.overview?.bookingsByStatus || []).length === 0 ? (
                  <p className="text-xs text-[#78716C] py-4">No booking records found.</p>
                ) : (
                  reports.overview.bookingsByStatus.map((row) => (
                    <div key={row._id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#1C1917]">{row._id}</span>
                      <span className="text-[#57534E]">
                        {row.count} bookings · {formatCurrencyINR(row.totalValue)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 space-y-3">
              <h2 className="font-serif text-lg font-medium">Rooms by Status</h2>
              <div className="divide-y divide-[#EFECE4]">
                {(reports.overview?.roomsByStatus || []).length === 0 ? (
                  <p className="text-xs text-[#78716C] py-4">No room inventory found.</p>
                ) : (
                  reports.overview.roomsByStatus.map((row) => (
                    <div key={row._id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#1C1917]">{row._id}</span>
                      <span className="font-mono text-[#57534E]">{row.count} rooms</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'revenue' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E6E0D4] rounded-xl p-6 space-y-4">
            <h2 className="font-serif text-lg font-medium">Monthly Revenue Breakdown</h2>
            <div className="h-64">
              {revenueChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[#78716C] bg-[#FAF8F4] rounded-lg border border-dashed border-[#E6E0D4]">
                  No revenue data for the selected filter.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFECE4" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#78716C' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#78716C' }} />
                    <Tooltip formatter={(val) => formatCurrencyINR(val)} />
                    <Bar dataKey="netRevenue" name="Net Revenue" fill="#8A6A33" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Property ID</th>
                  <th className="text-right px-5 py-3 font-medium">Transactions</th>
                  <th className="text-right px-5 py-3 font-medium">Gross Amount</th>
                  <th className="text-right px-5 py-3 font-medium">Refunded</th>
                  <th className="text-right px-5 py-3 font-medium">Net Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {(reports.revenue?.byBranch || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#78716C]">
                      No branch revenue records found.
                    </td>
                  </tr>
                ) : (
                  reports.revenue.byBranch.map((row, idx) => (
                    <tr key={row.propertyId || idx}>
                      <td className="px-5 py-3 font-mono text-xs text-[#1C1917]">
                        {row.propertyId || 'Unscoped'}
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-mono">{row.transactions}</td>
                      <td className="px-5 py-3 text-right text-xs font-mono">
                        {formatCurrencyINR(row.grossAmount)}
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-mono">
                        {formatCurrencyINR(row.refundedAmount)}
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-mono font-semibold">
                        {formatCurrencyINR(row.netRevenue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'occupancy' && (
        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Property ID</th>
                <th className="text-right px-5 py-3 font-medium">Total Rooms</th>
                <th className="text-right px-5 py-3 font-medium">Occupied</th>
                <th className="text-right px-5 py-3 font-medium">Reserved</th>
                <th className="text-right px-5 py-3 font-medium">Available</th>
                <th className="text-right px-5 py-3 font-medium">Occupancy %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {(reports.occupancy?.occupancyByBranch || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-[#78716C]">
                    No room occupancy records found.
                  </td>
                </tr>
              ) : (
                reports.occupancy.occupancyByBranch.map((row, idx) => (
                  <tr key={row.propertyId || idx}>
                    <td className="px-5 py-3 font-mono text-xs">{row.propertyId || 'Property'}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs">{row.totalRooms}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs">{row.occupiedRooms}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs">{row.reservedRooms}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs">{row.availableRooms}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-semibold">
                      {row.occupancyRatePercent}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 space-y-3">
            <h2 className="font-serif text-lg font-medium">Bookings by Status</h2>
            <div className="divide-y divide-[#EFECE4]">
              {(reports.bookings?.byStatus || []).length === 0 ? (
                <p className="text-xs text-[#78716C] py-4">No bookings found.</p>
              ) : (
                reports.bookings.byStatus.map((row) => (
                  <div key={row._id} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold">{row._id}</span>
                    <span>
                      {row.count} · {formatCurrencyINR(row.totalAmount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E6E0D4] rounded-xl p-5 space-y-3">
            <h2 className="font-serif text-lg font-medium">Bookings by Source</h2>
            <div className="divide-y divide-[#EFECE4]">
              {(reports.bookings?.bySource || []).length === 0 ? (
                <p className="text-xs text-[#78716C] py-4">No booking sources found.</p>
              ) : (
                reports.bookings.bySource.map((row) => (
                  <div key={row._id} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold">{row._id}</span>
                    <span>
                      {row.count} · {formatCurrencyINR(row.totalAmount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">Successful Gross</div>
              <div className="font-serif text-2xl font-medium mt-1">
                {formatCurrencyINR(reports.payments?.summary?.successfulGross || 0)}
              </div>
            </div>
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">Total Refunds</div>
              <div className="font-serif text-2xl font-medium mt-1">
                {formatCurrencyINR(reports.payments?.summary?.totalRefunds || 0)}
              </div>
            </div>
            <div className="bg-white border border-[#E6E0D4] rounded-xl p-5">
              <div className="text-xs text-[#78716C]">Net Collected</div>
              <div className="font-serif text-2xl font-medium mt-1">
                {formatCurrencyINR(reports.payments?.summary?.netCollected || 0)}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Payment Method</th>
                  <th className="text-right px-5 py-3 font-medium">Count</th>
                  <th className="text-right px-5 py-3 font-medium">Gross</th>
                  <th className="text-right px-5 py-3 font-medium">Refunded</th>
                  <th className="text-right px-5 py-3 font-medium">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {(reports.payments?.byMethod || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#78716C]">
                      No payment records found.
                    </td>
                  </tr>
                ) : (
                  reports.payments.byMethod.map((row) => (
                    <tr key={row._id}>
                      <td className="px-5 py-3 font-mono text-xs font-semibold">{row._id}</td>
                      <td className="px-5 py-3 text-right font-mono text-xs">{row.count}</td>
                      <td className="px-5 py-3 text-right font-mono text-xs">
                        {formatCurrencyINR(row.totalAmount)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs">
                        {formatCurrencyINR(row.refundedAmount)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold">
                        {formatCurrencyINR(row.netAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'gst' && (
        <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF8F4] text-xs text-[#78716C]">
              <tr>
                <th className="text-left px-5 py-3 font-medium">Property ID</th>
                <th className="text-right px-5 py-3 font-medium">Invoices</th>
                <th className="text-right px-5 py-3 font-medium">Taxable Subtotal</th>
                <th className="text-right px-5 py-3 font-medium">Total GST</th>
                <th className="text-right px-5 py-3 font-medium">Grand Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {(reports.gst?.gstByBranch || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#78716C]">
                    No invoice GST records found.
                  </td>
                </tr>
              ) : (
                reports.gst.gstByBranch.map((row, idx) => (
                  <tr key={row._id || idx}>
                    <td className="px-5 py-3 font-mono text-xs">{row._id || 'Property'}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs">{row.invoiceCount}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs">
                      {formatCurrencyINR(row.taxableSubtotal)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs">
                      {formatCurrencyINR(row.totalTaxAmount)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-semibold">
                      {formatCurrencyINR(row.grandTotal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
