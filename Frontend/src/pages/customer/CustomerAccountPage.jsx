import React, { useState } from 'react';
import { Link, NavLink, Navigate, useParams, useNavigate, useOutletContext } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  CalendarClock,
  History,
  XCircle,
  Receipt,
  Star,
  KeyRound,
  LogOut,
  Eye,
  Bell,
  Utensils,
  BedDouble,
  CheckCheck,
} from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import SafeImage from '../../components/common/SafeImage';
import { ConfirmDialog, Modal } from '../../components/common/Modal';
import PasswordInput from '../../components/common/PasswordInput';
import RoomServicePage from './RoomServicePage';
import { sanitizeMobileNumber } from '../../utils/mobileNumber';
import { formatINR } from '../../utils/hotelLogic';

const ACCOUNT_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'room-service', label: 'Room Service', icon: BedDouble },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'tables', label: 'Dining Tables', icon: Utensils },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'upcoming', label: 'Upcoming Bookings', icon: CalendarClock },
  { id: 'past', label: 'Past Bookings', icon: History },
  { id: 'cancelled', label: 'Cancelled Bookings', icon: XCircle },
  { id: 'payments', label: 'Payment History', icon: Receipt },
  { id: 'reviews', label: 'My Reviews', icon: Star },
  { id: 'password', label: 'Change Password', icon: KeyRound },
];

export default function CustomerAccountPage() {
  const { section } = useParams();
  const activeTab = section || 'overview';
  const navigate = useNavigate();
  const { hotel } = useOutletContext();
  const {
    auth,
    state,
    updateCustomerProfile,
    logoutCustomer,
    cancelBooking,
    cancelCustomerTableReservation,
    markCustomerNotificationRead,
    markAllCustomerNotificationsRead,
    addReview,
    showToast,
  } = useHotelSaaS();

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);

  // Profile state
  const [profileForm, setProfileForm] = useState({
    name: auth.customerUser?.name || '',
    phone: sanitizeMobileNumber(auth.customerUser?.phone),
    city: auth.customerUser?.city || '',
  });

  // Review state
  const [reviewForm, setReviewForm] = useState({
    tenantId: state.hotels[0]?.id || 'tenant-jaipur',
    rating: 5,
    title: '',
    comment: '',
  });

  if (state.loadingCustomer) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#57534E]">
        Loading Guest Account...
      </div>
    );
  }

  if (!auth.customerUser) {
    return <Navigate to="/auth/login" replace />;
  }

  const userEmail = auth.customerUser.email.toLowerCase();
  const myBookings = state.bookings;
  const upcomingBookings = myBookings.filter((b) =>
    ['Confirmed', 'Pending', 'Checked-in'].includes(b.status)
  );
  const pastBookings = myBookings.filter((b) => b.status === 'Checked-out');
  const cancelledBookings = myBookings.filter((b) => b.status === 'Cancelled');
  const myPayments = state.payments.filter((p) =>
    myBookings.some((b) => b.id === p.bookingId)
  );
  const myReviews = state.reviews.filter(
    (r) => r.guestEmail?.toLowerCase() === userEmail
  );
  const myNotifications = state.customerNotifications || [];
  const unreadNotificationCount = myNotifications.filter((n) => !n.read).length;
  const myTableReservations = state.customerTableReservations || [];

  const renderBookingRows = (list, allowCancel = false) => {
    if (list.length === 0) {
      return (
        <div className="bg-white border border-[#EAE3D7] rounded-lg p-10 text-center space-y-3">
          <p className="text-sm text-[#262522]/70">No reservations found in this category.</p>
          <Link
            to="/booking"
            className="inline-block px-5 py-2 bg-[#542B32] text-white text-xs font-semibold rounded-md"
          >
            Reserve a Luxury Stay
          </Link>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {list.map((b) => {
          const hotel = state.hotels.find((h) => h.id === b.tenantId);
          return (
            <div
              key={b.id}
              className="bg-white border border-[#EAE3D7] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#262522]/65">
                  <span className="font-mono font-semibold text-[#542B32]">{b.id}</span>
                  <span>·</span>
                  <span>{hotel?.name}</span>
                  <StatusBadge status={b.status} />
                  <StatusBadge status={b.paymentStatus} />
                </div>
                <div className="font-serif text-xl text-[#262522]">
                  {b.roomCount}× {b.categoryName}
                </div>
                <div className="text-xs text-[#262522]/70 tabular-nums">
                  {b.checkIn} → {b.checkOut} ({b.nights} nights) · Room {b.roomNumbers.join(', ')}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right mr-2">
                  <div className="text-xs text-[#262522]/60">Total</div>
                  <div className="font-serif text-lg text-[#542B32] tabular-nums">
                    {formatINR(b.pricing.totalAmount)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBooking(b)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#EAE3D7] text-xs font-semibold rounded-md hover:bg-[#F8F5EF] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> Details
                </button>
                <Link
                  to={`/booking/confirmation/${b.id}`}
                  className="px-3 py-2 bg-[#173F35] text-white text-xs font-semibold rounded-md"
                >
                  Invoice
                </Link>
                {allowCancel && b.status !== 'Checked-in' && (
                  <button
                    type="button"
                    onClick={() => setConfirmCancelId(b.id)}
                    className="px-3 py-2 border border-red-200 text-red-700 text-xs font-semibold rounded-md hover:bg-red-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="bg-[#FBF9F5] min-h-screen py-6 sm:py-8">
      <div className="w-full px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
        {/* Left-Aligned Sticky Sidebar */}
        <aside className="bg-white border border-[#E6DEC8] rounded-xl p-5 space-y-4 shadow-[0_1px_2px_rgba(24,21,18,0.03)] lg:sticky lg:top-24">
          <div className="pb-4 border-b border-[#E6DEC8]">
            <div className="text-[11px] uppercase tracking-[0.16em] text-[#8A6A33] font-semibold">
              Guest Circle
            </div>
            <div className="font-serif text-2xl text-[#1C1917] mt-0.5 truncate">{auth.customerUser.name}</div>
            <div className="text-xs text-[#57534E] truncate">{auth.customerUser.email}</div>
          </div>

          <nav className="space-y-1">
            {ACCOUNT_TABS.map((tab) => {
              const Icon = tab.icon;
              const to = tab.id === 'overview' ? '/account' : `/account/${tab.id}`;
              return (
                <NavLink
                  key={tab.id}
                  to={to}
                  end={tab.id === 'overview'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#542B32] text-white shadow-sm'
                        : 'text-[#1C1917]/80 hover:bg-[#FBF9F5] hover:text-[#542B32]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1 truncate">{tab.label}</span>
                  {tab.id === 'notifications' && unreadNotificationCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-500 text-white font-bold">
                      {unreadNotificationCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              logoutCustomer();
              navigate(hotel?.slug ? `/${hotel.slug}` : '/hotels');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg border-t border-[#E6DEC8] pt-4 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </aside>

        {/* Main Account View — Full Remaining Space */}
        <div className="min-w-0 space-y-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-[#E6DEC8] rounded-xl p-5">
                  <div className="text-xs text-[#57534E]">Upcoming &amp; Active Stays</div>
                  <div className="font-serif text-3xl text-[#542B32] mt-1 tabular-nums">
                    {upcomingBookings.length}
                  </div>
                </div>
                <div className="bg-white border border-[#E6DEC8] rounded-xl p-5">
                  <div className="text-xs text-[#57534E]">Completed Stays</div>
                  <div className="font-serif text-3xl text-[#173F35] mt-1 tabular-nums">
                    {pastBookings.length}
                  </div>
                </div>
                <Link
                  to="/account/notifications"
                  className="bg-white border border-[#E6DEC8] rounded-xl p-5 hover:border-[#C4A46A] transition-colors"
                >
                  <div className="text-xs text-[#57534E]">Unread Alerts</div>
                  <div className="font-serif text-3xl text-[#8A6A33] mt-1 tabular-nums">
                    {unreadNotificationCount}
                  </div>
                </Link>
              </div>

              <div className="space-y-3">
                <h2 className="font-serif text-2xl text-[#262522]">Upcoming &amp; Active Reservations</h2>
                {renderBookingRows(upcomingBookings, true)}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl text-[#262522]">Live Notifications</h2>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    Real-time updates for room reservations, check-ins, payments, and dining tables.
                  </p>
                </div>
                {myNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllCustomerNotificationsRead}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#E6DEC8] rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
                  >
                    <CheckCheck className="w-4 h-4" /> Mark All Read
                  </button>
                )}
              </div>

              <div className="bg-white border border-[#EAE3D7] rounded-xl divide-y divide-[#F0ECE1]">
                {!myNotifications.length ? (
                  <div className="p-10 text-center text-sm text-[#57534E]">
                    No notifications yet. Status updates from the hotel will appear here live.
                  </div>
                ) : (
                  myNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => !n.read && markCustomerNotificationRead(n.id)}
                      className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                        n.read ? 'opacity-75' : 'bg-amber-50/40 cursor-pointer hover:bg-amber-50/70'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Bell className={`w-4 h-4 mt-1 shrink-0 ${n.read ? 'text-[#78716C]' : 'text-[#8A6A33]'}`} />
                        <div>
                          <div className="text-[11px] font-semibold text-[#8A6A33]">
                            {n.category} · <span className="tabular-nums text-[#78716C]">{n.createdAt}</span>
                          </div>
                          <div className="text-sm font-semibold text-[#1C1917]">{n.title}</div>
                          <p className="text-xs text-[#57534E] mt-0.5 leading-relaxed">{n.message}</p>
                        </div>
                      </div>
                      {!n.read && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">
                          New
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'tables' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-2xl text-[#262522]">My Dining Table Reservations</h2>
                <Link
                  to="/dining"
                  className="px-4 py-2 bg-[#542B32] text-white text-xs font-semibold rounded-lg"
                >
                  Reserve Another Table
                </Link>
              </div>
              {!myTableReservations.length ? (
                <div className="bg-white border border-[#EAE3D7] rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm text-[#57534E]">No table reservations yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myTableReservations.map((r) => (
                    <div
                      key={r._id}
                      className="bg-white border border-[#EAE3D7] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                          <span className="font-mono font-semibold text-[#542B32]">{r.reservationNumber}</span>
                          <span>·</span>
                          <span>{(r.section || 'DINING').replaceAll('_', ' ')}</span>
                          {r.tableNumber && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-[#8A6A33]">Table {r.tableNumber}</span>
                            </>
                          )}
                          <span>·</span>
                          <span>{r.propertyId?.hotelName || r.propertyId?.name || hotel?.name}</span>
                          <StatusBadge
                            status={
                              r.status === 'APPROVED'
                                ? 'Confirmed'
                                : r.status === 'SEATED'
                                  ? 'Checked-in'
                                  : r.status === 'COMPLETED'
                                    ? 'Checked-out'
                                    : r.status === 'CANCELLED'
                                      ? 'Cancelled'
                                      : 'Pending'
                            }
                          />
                        </div>
                        <div className="font-serif text-xl text-[#1C1917]">{r.venueTitle}</div>
                        <div className="text-xs text-[#57534E] tabular-nums">
                          {r.reservationDate} · {r.timeSlot} · {r.partySize} Guest(s) · {r.seatingPreference}
                        </div>
                        {r.adminNote && (
                          <div className="text-xs text-[#8A6A33]">Hotel Note: {r.adminNote}</div>
                        )}
                      </div>
                      {!['CANCELLED', 'COMPLETED'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => cancelCustomerTableReservation(r._id, 'Cancelled by customer')}
                          className="px-3.5 py-2 border border-red-200 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-50 cursor-pointer self-start sm:self-center"
                        >
                          Cancel Table
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-5">
              <h2 className="font-serif text-2xl text-[#262522]">My Profile</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateCustomerProfile(profileForm);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#262522]/75 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#262522]/75 mb-1">Email</label>
                  <input
                    type="email"
                    disabled
                    value={auth.customerUser.email}
                    className="w-full px-3 py-2 text-sm bg-slate-100 border border-[#EAE3D7] rounded-md text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#262522]/75 mb-1">Phone</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    title="Enter exactly 10 digits"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: sanitizeMobileNumber(e.target.value) })}
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#262522]/75 mb-1">City</label>
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    Save Profile
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'upcoming' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#262522]">Upcoming &amp; Current Bookings</h2>
              {renderBookingRows(upcomingBookings, true)}
            </div>
          )}

          {activeTab === 'past' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#262522]">Past Stays</h2>
              {renderBookingRows(pastBookings, false)}
            </div>
          )}

          {activeTab === 'cancelled' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#262522]">Cancelled Bookings</h2>
              {renderBookingRows(cancelledBookings, false)}
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="bg-white border border-[#EAE3D7] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EAE3D7]">
                <h2 className="font-serif text-2xl text-[#262522]">Payment History</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F8F5EF] text-xs text-[#262522]/70">
                    <tr>
                      <th className="text-left px-5 py-3">Transaction</th>
                      <th className="text-left px-5 py-3">Booking</th>
                      <th className="text-left px-5 py-3">Date</th>
                      <th className="text-left px-5 py-3">Method</th>
                      <th className="text-left px-5 py-3">Status</th>
                      <th className="text-right px-5 py-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE3D7]">
                    {myPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-5 py-3 font-mono text-xs">{p.id}</td>
                        <td className="px-5 py-3 font-mono text-xs text-[#542B32]">{p.bookingId}</td>
                        <td className="px-5 py-3 text-xs tabular-nums">{p.date}</td>
                        <td className="px-5 py-3 text-xs">{p.method}</td>
                        <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                        <td className="px-5 py-3 text-right font-medium tabular-nums">
                          {formatINR(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E6DEC8] rounded-xl p-6 space-y-4">
                <h2 className="font-serif text-2xl text-[#1C1917]">Share a Guest Review</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addReview(reviewForm);
                    setReviewForm({ ...reviewForm, title: '', comment: '' });
                  }}
                  className="space-y-4 max-w-2xl"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Property</label>
                      <div className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E6DEC8] rounded-lg text-[#1C1917]">
                        {state.hotels[0]?.name || 'Hotel Website'}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Rating</label>
                      <select
                        value={reviewForm.rating}
                        onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>{n} Stars</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                    placeholder="Headline of your stay"
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                  />
                  <textarea
                    rows={3}
                    required
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                    placeholder="Tell us about your hospitality experience..."
                    className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    Publish Review
                  </button>
                </form>
              </div>

              <div className="space-y-3">
                {myReviews.map((rev) => {
                  const h = state.hotels.find((x) => x.id === rev.tenantId);
                  return (
                    <div key={rev.id} className="bg-white border border-[#EAE3D7] rounded-lg p-5 space-y-2">
                      <div className="flex justify-between text-xs text-[#262522]/65">
                        <span className="font-semibold text-[#542B32]">{h?.name}</span>
                        <span>{rev.date} · {rev.rating}/5 ★</span>
                      </div>
                      <div className="font-serif text-lg">{rev.title}</div>
                      <p className="text-sm text-[#262522]/80">{rev.comment}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'room-service' && <RoomServicePage embedded />}

          {activeTab === 'password' && (
            <div className="bg-white border border-[#EAE3D7] rounded-lg p-6 space-y-4 max-w-lg">
              <h2 className="font-serif text-2xl text-[#262522]">Change Password</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  e.target.reset();
                  showToast('Account password updated.');
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1">Current Password</label>
                  <PasswordInput required className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">New Password</label>
                  <PasswordInput required minLength={6} className="w-full px-3 py-2 text-sm bg-[#F8F5EF] border border-[#EAE3D7] rounded-md" />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-md cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Booking Details Modal */}
      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={`Reservation ${selectedBooking?.id || ''}`}
        subtitle={selectedBooking ? `${selectedBooking.categoryName} · Room ${selectedBooking.roomNumbers.join(', ')}` : ''}
      >
        {selectedBooking && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Status</span>
              <StatusBadge status={selectedBooking.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Check-in / Check-out</span>
              <span className="tabular-nums font-medium">
                {selectedBooking.checkIn} → {selectedBooking.checkOut}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Guests</span>
              <span>{selectedBooking.adults} Adults, {selectedBooking.children} Children</span>
            </div>
            {Array.isArray(selectedBooking.extraCharges) && selectedBooking.extraCharges.length > 0 && (
              <div className="space-y-1.5 border-t border-dashed pt-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#8A6A33]">
                  Room Service &amp; Folio Charges
                </div>
                {selectedBooking.extraCharges.map((ch) => (
                  <div key={ch.id || ch.referenceId || ch.description} className="flex justify-between text-xs gap-2">
                    <span className="text-slate-600 truncate">{ch.description}</span>
                    <span className="font-mono tabular-nums shrink-0">{formatINR(ch.amount)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-between border-t pt-3">
              <span className="font-semibold">Total Final Bill (incl. GST)</span>
              <span className="font-semibold text-[#542B32] tabular-nums">
                {formatINR(selectedBooking.pricing.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Paid Amount</span>
              <span className="tabular-nums">{formatINR(selectedBooking.paidAmount)}</span>
            </div>
            {Number(selectedBooking.balanceDue ?? Math.max(0, selectedBooking.pricing.totalAmount - selectedBooking.paidAmount)) > 0.01 && (
              <div className="flex justify-between font-semibold text-amber-800">
                <span>Balance Due at Hotel</span>
                <span className="tabular-nums">
                  {formatINR(selectedBooking.balanceDue ?? Math.max(0, selectedBooking.pricing.totalAmount - selectedBooking.paidAmount))}
                </span>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmCancelId)}
        onClose={() => setConfirmCancelId(null)}
        onConfirm={async () => {
          await cancelBooking(confirmCancelId, 'Cancelled by guest from Account Portal');
        }}
        title="Cancel Reservation?"
        message="This will cancel your reservation and initiate a simulated refund for any advance paid."
        confirmLabel="Cancel Reservation"
      />
    </div>
  );
}
