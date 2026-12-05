import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2, Pencil, Receipt } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatINR } from '../../utils/hotelLogic';

export default function RestaurantPage() {
  const { tenant, plan } = useOutletContext();
  const {
    state,
    hasPlanFeature,
    saveMenuItem,
    deleteMenuItem,
    createRoomServiceOrder,
    updateOrderStatus,
    postOrderToGuestBill,
  } = useHotelSaaS();

  const allowed = hasPlanFeature(tenant.id, 'restaurantPos');
  const [tab, setTab] = useState('orders');
  const [menuModal, setMenuModal] = useState(false);
  const [orderModal, setOrderModal] = useState(false);

  const menu = state.menuItems.filter((m) => m.tenantId === tenant.id);
  const orders = state.restaurantOrders.filter((o) => o.tenantId === tenant.id);
  const occupiedBookings = state.bookings.filter(
    (b) => b.tenantId === tenant.id && b.status === 'Checked-in'
  );

  const [menuForm, setMenuForm] = useState({
    id: null,
    name: '',
    category: 'Royal Mains',
    price: 1200,
    veg: true,
    available: true,
  });

  const [orderBookingId, setOrderBookingId] = useState(occupiedBookings[0]?.id || '');
  const [selectedMenuId, setSelectedMenuId] = useState(menu[0]?.id || '');
  const [orderQty, setOrderQty] = useState(1);

  if (!allowed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h1 className="text-xl font-bold">Restaurant &amp; Room Service Locked</h1>
        <p className="text-sm text-slate-500">
          Your <strong>{plan?.name}</strong> plan does not include Room Service POS. Upgrade in Super Admin to unlock.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#8A6A33] font-semibold">
            Culinary &amp; In-Room Dining
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] mt-0.5">
            Restaurant &amp; Room Service
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Manage in-room dining menus, kitchen orders, and direct folio billing.
          </p>
        </div>
        <div className="flex gap-1 p-1 bg-white border border-[#E6E0D4] rounded-lg shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <button type="button" onClick={() => setTab('orders')} className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'orders' ? 'bg-[#542B32] text-white' : 'text-[#57534E]'}`}>
            Room Service Orders ({orders.length})
          </button>
          <button type="button" onClick={() => setTab('menu')} className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'menu' ? 'bg-[#542B32] text-white' : 'text-[#57534E]'}`}>
            Menu Items ({menu.length})
          </button>
        </div>
      </div>

      {tab === 'orders' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setOrderBookingId(occupiedBookings[0]?.id || '');
                setSelectedMenuId(menu[0]?.id || '');
                setOrderModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#542B32] hover:bg-[#3F1F25] text-white text-xs font-semibold rounded-lg cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" /> New Room Order
            </button>
          </div>

          <div className="bg-white border border-[#E6E0D4] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F4] text-[11px] uppercase tracking-[0.08em] text-[#78716C] border-b border-[#E6E0D4]">
                <tr>
                  <th className="text-left px-5 py-3.5 font-semibold">Order</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Room &amp; Guest</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Items</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                  <th className="text-right px-5 py-3.5 font-semibold">Total</th>
                  <th className="text-right px-5 py-3.5 font-semibold">Folio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE1]">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold">{o.id}</td>
                    <td className="px-5 py-3">
                      <div className="font-medium">Room {o.roomNumber}</div>
                      <div className="text-xs text-slate-500">{o.guestName}</div>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">
                      {o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={o.status}
                        onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                        className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                      >
                        <option>Pending</option>
                        <option>Preparing</option>
                        <option>Ready</option>
                        <option>Delivered</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatINR(o.total)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {o.billedToRoom ? (
                        <StatusBadge status="Paid" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => postOrderToGuestBill(o.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-amber-600 text-white rounded cursor-pointer"
                        >
                          <Receipt className="w-3 h-3" /> Post to Folio
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setMenuForm({ id: null, name: '', category: 'Royal Mains', price: 1200, veg: true, available: true });
                setMenuModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Menu Item
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="text-left px-5 py-3">Dish</th>
                  <th className="text-left px-5 py-3">Category</th>
                  <th className="text-left px-5 py-3">Diet</th>
                  <th className="text-right px-5 py-3">Price</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {menu.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 font-medium">{m.name}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{m.category}</td>
                    <td className="px-5 py-3 text-xs">{m.veg ? 'Vegetarian' : 'Non-Veg'}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">{formatINR(m.price)}</td>
                    <td className="px-5 py-3 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuForm({ ...m });
                          setMenuModal(true);
                        }}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMenuItem(m.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={menuModal} onClose={() => setMenuModal(false)} title={menuForm.id ? 'Edit Menu Item' : 'Add Menu Item'}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMenuItem(tenant.id, { ...menuForm, price: Number(menuForm.price) });
            setMenuModal(false);
          }}
          className="space-y-4"
        >
          <input type="text" required placeholder="Dish Name" value={menuForm.name} onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="grid grid-cols-2 gap-4">
            <input type="text" required placeholder="Category" value={menuForm.category} onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            <input type="number" required min={50} value={menuForm.price} onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={menuForm.veg} onChange={(e) => setMenuForm({ ...menuForm, veg: e.target.checked })} />
            <span>Vegetarian Dish</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMenuModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Save</button>
          </div>
        </form>
      </Modal>

      <Modal open={orderModal} onClose={() => setOrderModal(false)} title="Create Room Service Order">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const dish = menu.find((m) => m.id === selectedMenuId);
            if (!dish || !orderBookingId) return;
            createRoomServiceOrder(tenant.id, {
              bookingId: orderBookingId,
              items: [{ name: dish.name, qty: Number(orderQty), price: dish.price }],
            });
            setOrderModal(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Occupied Room / Guest</label>
            <select required value={orderBookingId} onChange={(e) => setOrderBookingId(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg">
              {occupiedBookings.map((b) => (
                <option key={b.id} value={b.id}>Room {b.roomNumbers.join(', ')} — {b.guestName}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium mb-1">Menu Item</label>
              <select value={selectedMenuId} onChange={(e) => setSelectedMenuId(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg">
                {menu.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({formatINR(m.price)})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Qty</label>
              <input type="number" min={1} value={orderQty} onChange={(e) => setOrderQty(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOrderModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm bg-slate-900 text-white rounded-lg cursor-pointer">Send to Kitchen</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
