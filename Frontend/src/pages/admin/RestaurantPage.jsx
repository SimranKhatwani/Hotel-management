import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Utensils,
  XCircle,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import MenuManagementPanel from './MenuManagementPanel';
import RestaurantOrderEntryPanel from './RestaurantOrderEntryPanel';
import RestaurantBillModal from './RestaurantBillModal';
import { adminApi } from '../../services/hotelBackendApi';
import { formatINR } from '../../utils/hotelLogic';

const SECTIONS = [
  { value: 'DINING', label: 'Dining' },
  { value: 'HIGH_TEA', label: 'High Tea' },
  { value: 'POOLSIDE_DINING', label: 'Poolside Dining' },
];

const NEXT_STATUS_BY_TYPE = {
  RESTAURANT: {
    PENDING: ['ACCEPTED', 'CANCELLED'],
    ACCEPTED: ['PREPARING', 'CANCELLED'],
    PREPARING: ['READY', 'CANCELLED'],
    READY: ['DELIVERED', 'COMPLETED'],
    DELIVERED: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: [],
  },
  ROOM_SERVICE: {
    PENDING: ['ACCEPTED', 'CANCELLED'],
    ACCEPTED: ['PREPARING', 'CANCELLED'],
    PREPARING: ['READY', 'CANCELLED'],
    READY: ['OUT_FOR_DELIVERY', 'DELIVERED'],
    OUT_FOR_DELIVERY: ['DELIVERED'],
    DELIVERED: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: [],
  },
};

function mapReservationBadge(status) {
  if (status === 'APPROVED') return 'Confirmed';
  if (status === 'SEATED') return 'Checked-in';
  if (status === 'COMPLETED') return 'Checked-out';
  if (status === 'CANCELLED') return 'Cancelled';
  return 'Pending';
}

export default function RestaurantPage() {
  const { tenant, plan } = useOutletContext();
  const { state, hasPlanFeature, showToast, loadAdminWorkspace } = useHotelSaaS();

  const allowed = hasPlanFeature(tenant.id, 'restaurantPos');
  const [tab, setTab] = useState('pos');

  // Shared dining operational state
  const [tables, setTables] = useState([]);
  const [restaurantOrders, setRestaurantOrders] = useState([]);
  const [restaurantPagination, setRestaurantPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [roomServiceOrders, setRoomServiceOrders] = useState([]);
  const [roomServicePagination, setRoomServicePagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderSectionFilter, setOrderSectionFilter] = useState('');
  const [orderDateFilter, setOrderDateFilter] = useState('');
  const [restPage, setRestPage] = useState(1);
  const [rsPage, setRsPage] = useState(1);

  const [resSectionFilter, setResSectionFilter] = useState('');
  const [resStatusFilter, setResStatusFilter] = useState('');
  const [resDateFilter, setResDateFilter] = useState('');
  const [resSearch, setResSearch] = useState('');

  // Modals
  const [billModalId, setBillModalId] = useState('');
  const [historyOrder, setHistoryOrder] = useState(null);
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [tableForm, setTableForm] = useState({
    id: '',
    section: 'DINING',
    tableNumber: '',
    tableName: '',
    capacity: 4,
    isAvailable: true,
  });
  const [savingTable, setSavingTable] = useState(false);

  // Room service manual entry modal
  const [rsModalOpen, setRsModalOpen] = useState(false);
  const [rsMenuItems, setRsMenuItems] = useState([]);
  const [rsBookingId, setRsBookingId] = useState('');
  const [rsItemId, setRsItemId] = useState('');
  const [rsServingId, setRsServingId] = useState('');
  const [rsQty, setRsQty] = useState(1);
  const [rsInstructions, setRsInstructions] = useState('');
  const [creatingRs, setCreatingRs] = useState(false);

  const occupiedBookings = useMemo(
    () => state.bookings.filter((b) => b.tenantId === tenant.id && b.status === 'Checked-in'),
    [state.bookings, tenant.id]
  );

  const guests = useMemo(
    () => state.guests.filter((g) => g.tenantId === tenant.id),
    [state.guests, tenant.id]
  );

  const tableReservations = useMemo(
    () =>
      (state.tableReservations || []).filter(
        (r) => !r.propertyId || r.propertyId?._id === tenant.id || r.propertyId === tenant.id
      ),
    [state.tableReservations, tenant.id]
  );

  const filteredReservations = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return tableReservations.filter((r) => {
      if (resSectionFilter && (r.section || 'DINING') !== resSectionFilter) return false;
      if (resStatusFilter && r.status !== resStatusFilter) return false;
      if (resDateFilter && r.reservationDate !== resDateFilter) return false;
      if (!q) return true;
      return `${r.reservationNumber} ${r.guestName} ${r.guestPhone || ''} ${r.tableNumber || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [tableReservations, resSectionFilter, resStatusFilter, resDateFilter, resSearch]);

  const pendingReservationsCount = useMemo(
    () => tableReservations.filter((r) => r.status === 'PENDING').length,
    [tableReservations]
  );

  const loadDiningData = useCallback(async () => {
    if (!tenant?.id) return;
    setLoadingOrders(true);
    try {
      const [tablesRes, restRes, rsRes] = await Promise.all([
        adminApi.getDiningTables({ propertyId: tenant.id }),
        adminApi.getDiningOrders({
          propertyId: tenant.id,
          orderType: 'RESTAURANT',
          page: restPage,
          limit: 20,
          ...(orderSectionFilter ? { section: orderSectionFilter } : {}),
          ...(orderStatusFilter ? { status: orderStatusFilter } : {}),
          ...(orderDateFilter ? { date: orderDateFilter } : {}),
          ...(orderSearch.trim() ? { search: orderSearch.trim() } : {}),
        }),
        adminApi.getDiningOrders({
          propertyId: tenant.id,
          orderType: 'ROOM_SERVICE',
          page: rsPage,
          limit: 20,
          ...(orderStatusFilter ? { status: orderStatusFilter } : {}),
          ...(orderDateFilter ? { date: orderDateFilter } : {}),
          ...(orderSearch.trim() ? { search: orderSearch.trim() } : {}),
        }),
      ]);
      setTables(tablesRes.tables || []);
      setRestaurantOrders(restRes.orders || []);
      setRestaurantPagination(restRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setRoomServiceOrders(rsRes.orders || []);
      setRoomServicePagination(rsRes.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load dining operations.', 'error');
    } finally {
      setLoadingOrders(false);
    }
  }, [
    tenant.id,
    restPage,
    rsPage,
    orderSectionFilter,
    orderStatusFilter,
    orderDateFilter,
    orderSearch,
    showToast,
  ]);

  useEffect(() => {
    loadDiningData();
  }, [loadDiningData]);

  useEffect(() => {
    const onSync = () => {
      loadDiningData();
    };
    window.addEventListener('dining-sync', onSync);
    return () => window.removeEventListener('dining-sync', onSync);
  }, [loadDiningData]);

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      await adminApi.updateDiningOrderStatus(orderId, nextStatus);
      showToast(`Order marked ${nextStatus.replaceAll('_', ' ')}.`);
      Promise.all([loadDiningData(), loadAdminWorkspace()]).catch(() => {});
    } catch (err) {
      showToast(err.response?.data?.message || 'Status transition failed.', 'error');
    }
  };

  const handleReservationUpdate = async (reservationId, payload) => {
    try {
      await adminApi.updateTableReservationDetails(reservationId, payload);
      showToast('Reservation updated.');
      await loadAdminWorkspace();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update reservation.', 'error');
    }
  };

  const openSaveTable = (table = null) => {
    if (table) {
      setTableForm({
        id: table._id,
        section: table.section || 'DINING',
        tableNumber: table.tableNumber || '',
        tableName: table.tableName || '',
        capacity: Number(table.capacity || 4),
        isAvailable: table.isAvailable !== false,
      });
    } else {
      setTableForm({
        id: '',
        section: 'DINING',
        tableNumber: '',
        tableName: '',
        capacity: 4,
        isAvailable: true,
      });
    }
    setTableModalOpen(true);
  };

  const submitTableForm = async (e) => {
    e.preventDefault();
    setSavingTable(true);
    try {
      const payload = {
        section: tableForm.section,
        tableNumber: tableForm.tableNumber,
        tableName: tableForm.tableName,
        capacity: Number(tableForm.capacity || 2),
        isAvailable: Boolean(tableForm.isAvailable),
      };
      if (tableForm.id) {
        await adminApi.updateDiningTable(tableForm.id, payload);
        showToast('Dining table updated.');
      } else {
        await adminApi.createDiningTable(payload);
        showToast('Dining table created.');
      }
      setTableModalOpen(false);
      await loadDiningData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save dining table.', 'error');
    } finally {
      setSavingTable(false);
    }
  };

  const removeTable = async (id) => {
    try {
      await adminApi.deleteDiningTable(id);
      showToast('Dining table deactivated.');
      await loadDiningData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to remove table.', 'error');
    }
  };

  const openRoomServiceModal = async () => {
    setRsBookingId(occupiedBookings[0]?.id || '');
    setRsQty(1);
    setRsInstructions('');
    setRsModalOpen(true);
    try {
      const res = await adminApi.getMenuItems({
        propertyId: tenant.id,
        status: 'ACTIVE',
        limit: 200,
      });
      const eligible = (res.items || []).filter(
        (i) => i.roomServiceAvailable && i.isAvailable && !i.isArchived && i.status === 'ACTIVE'
      );
      setRsMenuItems(eligible);
      if (eligible[0]) {
        setRsItemId(eligible[0]._id);
        const def = eligible[0].servingOptions?.find((o) => o.isDefault) || eligible[0].servingOptions?.[0];
        setRsServingId(def?._id || '');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not load Room Service dishes.', 'error');
    }
  };

  const submitRoomServiceModal = async (e) => {
    e.preventDefault();
    if (!rsBookingId || !rsItemId) return;
    setCreatingRs(true);
    try {
      await adminApi.createAdminRoomServiceOrder({
        bookingId: rsBookingId,
        specialInstructions: rsInstructions.trim(),
        items: [
          {
            menuItemId: rsItemId,
            servingOptionId: rsServingId || undefined,
            quantity: Number(rsQty || 1),
          },
        ],
        idempotencyKey: `admin-rs-${rsBookingId}-${Date.now()}`,
      });
      setRsModalOpen(false);
      showToast('Room Service order created & posted to guest folio.');
      Promise.all([loadDiningData(), loadAdminWorkspace()]).catch(() => {});
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create room service order.', 'error');
    } finally {
      setCreatingRs(false);
    }
  };

  if (!allowed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h1 className="text-xl font-bold">Restaurant &amp; Room Service Locked</h1>
        <p className="text-sm text-slate-500">
          Your <strong>{plan?.name}</strong> plan does not include Restaurant &amp; Room Service POS.
        </p>
      </div>
    );
  }

  const renderOrderTable = (ordersList, orderType, pagination, pageSetter) => (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E6E0D4] bg-white p-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-2.5" />
          <input
            value={orderSearch}
            onChange={(e) => {
              setOrderSearch(e.target.value);
              pageSetter(1);
            }}
            placeholder={
              orderType === 'RESTAURANT'
                ? 'Search order#, table#, guest...'
                : 'Search order#, room#, guest...'
            }
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
          />
        </div>
        {orderType === 'RESTAURANT' && (
          <select
            value={orderSectionFilter}
            onChange={(e) => {
              setOrderSectionFilter(e.target.value);
              pageSetter(1);
            }}
            className="px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
          >
            <option value="">All Sections</option>
            {SECTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}
        <select
          value={orderStatusFilter}
          onChange={(e) => {
            setOrderStatusFilter(e.target.value);
            pageSetter(1);
          }}
          className="px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          {Object.keys(NEXT_STATUS_BY_TYPE[orderType]).map((st) => (
            <option key={st} value={st}>
              {st.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={orderDateFilter}
          onChange={(e) => {
            setOrderDateFilter(e.target.value);
            pageSetter(1);
          }}
          className="px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
        />
      </div>

      <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
        {loadingOrders ? (
          <div className="p-10 text-center text-sm text-[#57534E]">Loading orders...</div>
        ) : !ordersList.length ? (
          <div className="p-10 text-center text-sm text-[#57534E]">
            No {orderType === 'RESTAURANT' ? 'restaurant' : 'room service'} orders match these filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Order</th>
                  <th className="text-left px-4 py-3 font-semibold">
                    {orderType === 'RESTAURANT' ? 'Section & Table' : 'Room & Booking'}
                  </th>
                  <th className="text-left px-4 py-3 font-semibold">Items</th>
                  <th className="text-left px-4 py-3 font-semibold">Status &amp; Transitions</th>
                  <th className="text-right px-4 py-3 font-semibold">Total</th>
                  <th className="text-right px-4 py-3 font-semibold">Billing / Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE1]">
                {ordersList.map((order) => {
                  const nextStates = NEXT_STATUS_BY_TYPE[orderType][order.status] || [];
                  return (
                    <tr key={order._id}>
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono text-xs font-semibold text-[#542B32]">
                          {order.orderNumber}
                        </div>
                        <div className="text-[11px] text-[#57534E]">
                          {new Date(order.createdAt).toLocaleString()}
                        </div>
                        {order.createdByStaffName && (
                          <div className="text-[11px] text-[#8A6A33]">By: {order.createdByStaffName}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-xs">
                        {orderType === 'RESTAURANT' ? (
                          <>
                            <div className="font-semibold text-[#1C1917]">
                              {(order.section || 'DINING').replaceAll('_', ' ')} · Table {order.tableNumber}
                            </div>
                            <div className="text-[#57534E]">
                              {order.guestName || 'Walk-in Guest'}
                              {order.reservationId?.reservationNumber
                                ? ` · Res ${order.reservationId.reservationNumber}`
                                : ''}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-semibold text-[#1C1917]">
                              Room {order.roomNumber || 'Assigned'} · {order.guestName}
                            </div>
                            <div className="text-[#57534E]">
                              Booking {order.bookingId?.bookingNumber || String(order.bookingId || '').slice(-6)}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-xs text-[#1C1917]">
                        {(order.items || []).map((item, idx) => (
                          <div key={`${item.menuItemId}-${idx}`}>
                            <span className="font-semibold">{item.quantity}x</span> {item.name} ({item.servingName})
                            {item.addons?.length > 0 && (
                              <span className="text-[#8A6A33]">
                                {' '}
                                + {item.addons.map((a) => a.name).join(', ')}
                              </span>
                            )}
                          </div>
                        ))}
                        {order.specialInstructions && (
                          <div className="text-[11px] italic text-[#57534E] mt-1">
                            Note: {order.specialInstructions}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="space-y-1.5">
                          <span className="inline-block rounded-full bg-[#FAF8F4] border border-[#E6E0D4] px-2.5 py-0.5 text-[11px] font-semibold text-[#1C1917]">
                            {order.status.replaceAll('_', ' ')}
                          </span>
                          {nextStates.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {nextStates.map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleStatusChange(order._id, st)}
                                  className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                                    st === 'CANCELLED'
                                      ? 'border border-rose-200 text-rose-700 hover:bg-rose-50'
                                      : 'bg-[#542B32] text-white hover:bg-[#3F1F25]'
                                  }`}
                                >
                                  {st === 'CANCELLED' ? 'Cancel' : `Mark ${st.replaceAll('_', ' ')}`}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right font-mono text-xs tabular-nums">
                        <div className="font-bold text-[#1C1917]">{formatINR(order.totalAmount)}</div>
                        <div className="text-[11px] text-[#57534E]">
                          Incl. {formatINR(order.taxAmount)} tax
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right space-y-1.5 whitespace-nowrap">
                        {orderType === 'RESTAURANT' && order.billId ? (
                          <div>
                            <button
                              type="button"
                              onClick={() => setBillModalId(order.billId._id || order.billId)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                ['PAID', 'CHARGED_TO_ROOM'].includes(order.paymentStatus)
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-600 text-white hover:bg-amber-700'
                              }`}
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              {['PAID', 'CHARGED_TO_ROOM'].includes(order.paymentStatus)
                                ? 'View / Print Bill'
                                : 'Bill & Settle'}
                            </button>
                          </div>
                        ) : (
                          <div>
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                order.folioPosted
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {order.status === 'CANCELLED'
                                ? 'Folio Reversed'
                                : order.folioPosted
                                  ? 'Posted to Folio'
                                  : 'Folio Pending'}
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setHistoryOrder(order)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                        >
                          <Clock className="w-3 h-3" /> History
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#E6E0D4] text-xs text-[#57534E]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} orders)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => pageSetter((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded border border-[#E6E0D4] disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => pageSetter((p) => p + 1)}
                className="px-3 py-1 rounded border border-[#E6E0D4] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const selectedRsDish = rsMenuItems.find((m) => m._id === rsItemId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Culinary, Dining &amp; In-Room Service
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Restaurant &amp; Room Service
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Manage Dining, High Tea &amp; Poolside menus, tables, reservations, restaurant bills, and room service folios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E6E0D4] rounded-lg shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          {[
            { id: 'pos', label: 'Restaurant POS' },
            { id: 'restaurant-orders', label: `Restaurant Orders (${restaurantPagination.total})` },
            { id: 'room-service', label: `Room Service (${roomServicePagination.total})` },
            {
              id: 'reservations',
              label: `Reservations (${tableReservations.length})`,
              badge: pendingReservationsCount,
            },
            { id: 'tables', label: `Tables (${tables.length})` },
            { id: 'menu', label: 'Menu Management' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
                tab === item.id ? 'bg-[#542B32] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-500 text-white font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {tab === 'pos' && (
        <RestaurantOrderEntryPanel
          propertyId={tenant.id}
          tables={tables}
          reservations={tableReservations}
          guests={guests}
          showToast={showToast}
          onOrderCreated={(res) => {
            loadDiningData();
            if (res?.bill?._id) setBillModalId(res.bill._id);
          }}
        />
      )}

      {tab === 'restaurant-orders' &&
        renderOrderTable(restaurantOrders, 'RESTAURANT', restaurantPagination, setRestPage)}

      {tab === 'room-service' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#57534E]">
              Room Service orders post automatically to the verified guest folio upon creation and reverse on cancellation.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={loadDiningData}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E6E0D4] bg-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
              <button
                type="button"
                onClick={openRoomServiceModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" /> New Room Service Order
              </button>
            </div>
          </div>
          {renderOrderTable(roomServiceOrders, 'ROOM_SERVICE', roomServicePagination, setRsPage)}
        </div>
      )}

      {tab === 'reservations' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E6E0D4] bg-white p-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-2.5" />
              <input
                value={resSearch}
                onChange={(e) => setResSearch(e.target.value)}
                placeholder="Search ref, guest, phone..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
              />
            </div>
            <select
              value={resSectionFilter}
              onChange={(e) => setResSectionFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
            >
              <option value="">All Dining Sections</option>
              {SECTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              value={resStatusFilter}
              onChange={(e) => setResStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="SEATED">Seated</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <input
              type="date"
              value={resDateFilter}
              onChange={(e) => setResDateFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
            />
          </div>

          <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
            {!filteredReservations.length ? (
              <div className="p-10 text-center text-sm text-[#57534E]">
                No table reservations match these filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-sm">
                  <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold">Ref</th>
                      <th className="text-left px-4 py-3 font-semibold">Guest</th>
                      <th className="text-left px-4 py-3 font-semibold">Section &amp; Table</th>
                      <th className="text-left px-4 py-3 font-semibold">Schedule</th>
                      <th className="text-left px-4 py-3 font-semibold">Status</th>
                      <th className="text-right px-4 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE1]">
                    {filteredReservations.map((r) => {
                      const matchingTables = tables.filter(
                        (t) =>
                          t.section === (r.section || 'DINING') && t.status === 'ACTIVE'
                      );
                      return (
                        <tr key={r._id}>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[#542B32]">
                            {r.reservationNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-[#1C1917]">{r.guestName}</div>
                            <div className="text-xs text-[#57534E]">
                              {r.guestPhone}
                              {r.guestEmail ? ` · ${r.guestEmail}` : ''}
                            </div>
                            {r.specialRequests && (
                              <div className="text-[11px] text-[#8A6A33] mt-0.5">
                                Note: {r.specialRequests}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs space-y-1">
                            <div className="font-medium text-[#1C1917] inline-flex items-center gap-1.5">
                              <Utensils className="w-3.5 h-3.5 text-[#C4A46A]" />
                              <span>
                                {(r.section || 'DINING').replaceAll('_', ' ')} · {r.venueTitle}
                              </span>
                            </div>
                            <div className="text-[#57534E]">
                              {r.seatingPreference || 'Standard'} · {r.partySize} Guest(s)
                            </div>
                            <select
                              value={r.tableId || ''}
                              onChange={(e) =>
                                handleReservationUpdate(r._id, {
                                  tableId: e.target.value || undefined,
                                })
                              }
                              className="px-2 py-1 text-xs border border-[#E6E0D4] rounded bg-[#FAF8F4]"
                            >
                              <option value="">Assign table...</option>
                              {matchingTables.map((t) => (
                                <option key={t._id} value={t._id}>
                                  {t.tableNumber} ({t.capacity} seats)
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#1C1917] tabular-nums">
                            <div className="font-semibold">{r.reservationDate}</div>
                            <div className="text-[#57534E]">{r.timeSlot}</div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={mapReservationBadge(r.status)} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                            {r.status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleReservationUpdate(r._id, { status: 'APPROVED' })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                              </button>
                            )}
                            {r.status === 'APPROVED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleReservationUpdate(r._id, { status: 'SEATED' })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#542B32] text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                Seat Guest
                              </button>
                            )}
                            {r.status === 'SEATED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleReservationUpdate(r._id, { status: 'COMPLETED' })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                Complete
                              </button>
                            )}
                            {!['COMPLETED', 'CANCELLED'].includes(r.status) && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleReservationUpdate(r._id, { status: 'CANCELLED' })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Cancel
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'tables' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#57534E]">
              Configure tables for Dining, High Tea, and Poolside Dining so reservations and restaurant orders map accurately.
            </p>
            <button
              type="button"
              onClick={() => openSaveTable()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#542B32] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Dining Table
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {SECTIONS.map((sec) => {
              const secTables = tables.filter((t) => t.section === sec.value);
              return (
                <div
                  key={sec.value}
                  className="rounded-xl border border-[#E6E0D4] bg-white p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-[#F0ECE1] pb-2">
                    <h3 className="font-serif text-base font-medium text-[#1C1917]">{sec.label}</h3>
                    <span className="text-xs font-mono text-[#8A6A33]">
                      {secTables.length} tables
                    </span>
                  </div>
                  {!secTables.length ? (
                    <div className="py-6 text-center text-xs text-[#57534E]">No tables yet.</div>
                  ) : (
                    <div className="space-y-2">
                      {secTables.map((table) => (
                        <div
                          key={table._id}
                          className="flex items-center justify-between rounded-lg border border-[#F0ECE1] bg-[#FAF8F4] px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[#1C1917]">
                              {table.tableNumber} {table.tableName ? `· ${table.tableName}` : ''}
                            </div>
                            <div className="text-[#57534E]">
                              {table.capacity} seats ·{' '}
                              <span
                                className={
                                  table.isAvailable ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'
                                }
                              >
                                {table.isAvailable ? 'Available' : 'Occupied'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openSaveTable(table)}
                              className="p-1.5 text-slate-600 hover:bg-white rounded cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeTable(table._id)}
                              className="p-1.5 text-rose-600 hover:bg-white rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'menu' && <MenuManagementPanel propertyId={tenant.id} />}

      <RestaurantBillModal
        billId={billModalId}
        open={Boolean(billModalId)}
        onClose={() => setBillModalId('')}
        occupiedBookings={occupiedBookings}
        onSettled={() => {
          loadDiningData();
          loadAdminWorkspace();
        }}
        showToast={showToast}
      />

      {/* Order Status History Modal */}
      <Modal
        open={Boolean(historyOrder)}
        onClose={() => setHistoryOrder(null)}
        title={historyOrder ? `Order Timeline · ${historyOrder.orderNumber}` : 'Order Timeline'}
      >
        {historyOrder && (
          <div className="space-y-3 text-xs">
            {(historyOrder.statusHistory || []).map((entry, idx) => (
              <div
                key={`${entry.status}-${idx}`}
                className="rounded-lg border border-[#E6E0D4] bg-[#FAF8F4] px-3 py-2 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-[#542B32] flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5" />
                    {entry.status.replaceAll('_', ' ')}
                  </div>
                  <div className="text-[#57534E] mt-0.5">
                    Updated by: {entry.changedByName || 'System'}
                    {entry.note ? ` · ${entry.note}` : ''}
                  </div>
                </div>
                <div className="text-[#78716C] whitespace-nowrap">
                  {new Date(entry.changedAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Add/Edit Dining Table Modal */}
      <Modal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        title={tableForm.id ? 'Edit Dining Table' : 'Add Dining Table'}
      >
        <form onSubmit={submitTableForm} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">Dining Section</label>
            <select
              value={tableForm.section}
              onChange={(e) => setTableForm((f) => ({ ...f, section: e.target.value }))}
              className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
            >
              {SECTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Table Number *
              </label>
              <input
                required
                value={tableForm.tableNumber}
                onChange={(e) => setTableForm((f) => ({ ...f, tableNumber: e.target.value }))}
                placeholder="e.g. T-05"
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Seating Capacity
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={tableForm.capacity}
                onChange={(e) => setTableForm((f) => ({ ...f, capacity: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Table Label / Location Note
            </label>
            <input
              value={tableForm.tableName}
              onChange={(e) => setTableForm((f) => ({ ...f, tableName: e.target.value }))}
              placeholder="e.g. Courtyard Window Table"
              className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#1C1917]">
            <input
              type="checkbox"
              checked={tableForm.isAvailable}
              onChange={(e) => setTableForm((f) => ({ ...f, isAvailable: e.target.checked }))}
            />
            Currently available for seating
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E0D4]">
            <button
              type="button"
              onClick={() => setTableModalOpen(false)}
              className="px-4 py-2 text-xs border border-[#E6E0D4] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingTable}
              className="px-5 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer"
            >
              {savingTable ? 'Saving...' : 'Save Table'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Manual Staff Room Service Order Modal */}
      <Modal
        open={rsModalOpen}
        onClose={() => setRsModalOpen(false)}
        title="Create Room Service Order"
      >
        <form onSubmit={submitRoomServiceModal} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Checked-In Room / Guest</label>
            <select
              required
              value={rsBookingId}
              onChange={(e) => setRsBookingId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
            >
              <option value="">Select in-house stay...</option>
              {occupiedBookings.map((b) => (
                <option key={b.id} value={b.id}>
                  Room {b.roomNumbers.join(', ')} — {b.guestName} ({b.bookingNumber || b.id.slice(-6)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Room Service Dish</label>
            <select
              required
              value={rsItemId}
              onChange={(e) => {
                const id = e.target.value;
                setRsItemId(id);
                const found = rsMenuItems.find((m) => m._id === id);
                const def = found?.servingOptions?.find((o) => o.isDefault) || found?.servingOptions?.[0];
                setRsServingId(def?._id || '');
              }}
              className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
            >
              {rsMenuItems.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} ({m.section.replaceAll('_', ' ')})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium mb-1">Serving Size</label>
              <select
                value={rsServingId}
                onChange={(e) => setRsServingId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg bg-white"
              >
                {(selectedRsDish?.servingOptions || []).map((opt) => (
                  <option key={opt._id || opt.name} value={opt._id}>
                    {opt.name} ({formatINR(opt.price)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Qty</label>
              <input
                type="number"
                min={1}
                value={rsQty}
                onChange={(e) => setRsQty(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Special Instructions</label>
            <input
              value={rsInstructions}
              onChange={(e) => setRsInstructions(e.target.value)}
              placeholder="Allergies, cutlery, or delivery timing"
              className="w-full px-3 py-2 text-xs border border-[#E6E0D4] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E0D4]">
            <button
              type="button"
              onClick={() => setRsModalOpen(false)}
              className="px-4 py-2 text-xs border border-[#E6E0D4] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingRs || !rsBookingId || !rsItemId}
              className="px-5 py-2 text-xs font-semibold bg-[#542B32] text-white rounded-lg cursor-pointer disabled:opacity-50"
            >
              {creatingRs ? 'Submitting...' : 'Send to Kitchen & Post Folio'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
