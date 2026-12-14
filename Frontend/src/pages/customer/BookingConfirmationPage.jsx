import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Printer, Download, Calendar, MapPin, ArrowRight } from 'lucide-react';
import { useHotelSaaS } from '../../context/HotelSaaSContext';
import StatusBadge from '../../components/common/StatusBadge';
import { downloadInvoiceHtml, openPrintableInvoiceWindow } from '../../components/common/TaxInvoiceModal';
import { formatINR } from '../../utils/hotelLogic';
import { customerApi } from '../../services/hotelBackendApi';
import { mapBooking, mapPayment } from '../../services/mappers';

export default function BookingConfirmationPage() {
  const { bookingId } = useParams();
  const { state, showToast } = useHotelSaaS();
  const [fetchedBooking, setFetchedBooking] = useState(null);
  const [fetchedPayment, setFetchedPayment] = useState(null);

  const stateBooking = state.bookings.find((b) => b.id === bookingId || b.bookingNumber === bookingId);
  const booking = stateBooking || fetchedBooking;
  const hotel = booking ? state.hotels.find((h) => h.id === booking.tenantId) || state.hotels[0] : null;
  const payment =
    (booking ? state.payments.find((p) => p.bookingId === booking.id) : null) || fetchedPayment;

  useEffect(() => {
    if (!stateBooking && bookingId) {
      Promise.all([
        customerApi.getBooking(bookingId).catch(() => null),
        customerApi.getBookingPayments(bookingId).catch(() => null),
      ]).then(([bRes, pRes]) => {
        if (bRes?.booking) {
          const paymentsList = pRes?.payments || [];
          setFetchedBooking(mapBooking(bRes.booking, { rooms: bRes.rooms || [], payments: paymentsList }));
          if (paymentsList[0]) {
            setFetchedPayment(mapPayment(paymentsList[0]));
          }
        }
      });
    }
  }, [stateBooking, bookingId]);

  if (!booking || !hotel) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-serif text-3xl">Reservation Reference Not Found</h1>
        <Link to="/hotels" className="text-sm font-medium text-[#542B32] underline">
          Return to Homepage
        </Link>
      </div>
    );
  }

  const buildBookingInvoice = () => ({
    title: 'Tax Invoice & Stay Confirmation',
    hotelName: hotel.name,
    hotelAddress: [hotel.address, hotel.city, hotel.state].filter(Boolean).join(', '),
    hotelPhone: hotel.phone || '',
    hotelEmail: hotel.email || '',
    gstin: hotel.gstin || '',
    invoiceNumber: `INV-${booking.bookingNumber || String(booking.id).slice(-6)}`,
    bookingRef: booking.bookingNumber || booking.id,
    ticketNumber: payment?.ticketNumber || '',
    roomLabel: `${booking.categoryName}${booking.roomNumbers?.length ? ` (Room ${booking.roomNumbers.join(', ')})` : ''}`,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    nights: booking.nights,
    guestName: booking.guestName,
    guestEmail: booking.guestEmail,
    guestPhone: booking.guestPhone,
    paymentMethod: payment?.method || 'Hotel Reservation',
    paymentStatus: booking.paymentStatus,
    issuedDate: new Date().toISOString().slice(0, 10),
    lineItems: [
      {
        title: `Accommodation Tariff (${booking.categoryName})`,
        subtitle: `${booking.roomCount} suite(s) × ${booking.nights} night(s)`,
        qtyLabel: `${booking.nights}n`,
        amount: booking.pricing.roomSubtotal,
      },
      ...(booking.pricing.mealPlanTotal > 0
        ? [{ title: `Meal Plan (${booking.mealPlanLabel || 'Included'})`, qtyLabel: '1', amount: booking.pricing.mealPlanTotal }]
        : []),
      ...(Array.isArray(booking.extraCharges) && booking.extraCharges.length > 0
        ? booking.extraCharges.map((ch) => ({
            title: ch.description || 'Room Service / Folio Charge',
            subtitle: `Incl. Tax: ${formatINR(ch.amount)}`,
            qtyLabel: '1',
            amount: Number(ch.baseAmount || ch.amount || 0),
          }))
        : booking.pricing.extrasTotal > 0
        ? [{ title: 'In-Room Dining & Additional Services', qtyLabel: '1', amount: booking.pricing.extrasBaseTotal ?? booking.pricing.extrasTotal }]
        : []),
    ],
    subtotal: Math.max(0, booking.pricing.roomSubtotal + booking.pricing.mealPlanTotal + (booking.pricing.extrasBaseTotal ?? booking.pricing.extrasTotal) - (booking.pricing.discount || 0)),
    discountAmount: booking.pricing.discount || 0,
    gstRate: booking.pricing.gstRate,
    gstAmount: booking.pricing.gstAmount,
    totalAmount: booking.pricing.totalAmount,
    paidAmount: booking.paidAmount || 0,
    balanceDue: Math.max(0, booking.pricing.totalAmount - (booking.paidAmount || 0)),
  });

  const handleDownloadInvoice = () => {
    downloadInvoiceHtml(buildBookingInvoice(), `Invoice-${booking.bookingNumber || booking.id}.html`);
    showToast(`Downloaded Invoice-${booking.bookingNumber || booking.id}.html`);
  };

  return (
    <div className="bg-[#FBF9F5] min-h-screen py-14">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-white border border-[#E6DEC8] rounded-xl p-8 sm:p-10 space-y-8 shadow-[0_1px_2px_rgba(24,21,18,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6DEC8] pb-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-full bg-emerald-50 text-emerald-700 shrink-0">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-800">
                  Reservation Confirmed
                </div>
                <h1 className="font-serif text-3xl text-[#1C1917] mt-1">
                  We Look Forward to Welcoming You
                </h1>
                <p className="text-sm text-[#57534E] mt-1">
                  Booking Reference: <span className="font-mono font-semibold text-[#542B32]">{booking.id}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-1.5">
              <StatusBadge status={booking.status} />
              <StatusBadge status={booking.paymentStatus} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="p-5 bg-[#FBF9F5] rounded-lg border border-[#E6DEC8] space-y-2">
              <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A6A33]">
                Property &amp; Suite
              </div>
              <div className="font-serif text-xl text-[#1C1917]">{hotel.name}</div>
              <div className="flex items-start gap-1.5 text-xs text-[#57534E]">
                <MapPin className="w-3.5 h-3.5 text-[#C4A46A] shrink-0 mt-0.5" />
                <span>{hotel.address}</span>
              </div>
              <div className="pt-2 text-xs text-[#1C1917]/85">
                <strong>Suite:</strong> {booking.roomCount}× {booking.categoryName} (Room{' '}
                {booking.roomNumbers.join(', ')})
              </div>
              <div className="text-xs text-[#1C1917]/85">
                <strong>Meal Plan:</strong> {booking.mealPlanName}
              </div>
            </div>

            <div className="p-5 bg-[#FBF9F5] rounded-lg border border-[#E6DEC8] space-y-2">
              <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A6A33]">
                Stay &amp; Guest Details
              </div>
              <div className="font-medium text-[#1C1917]">{booking.guestName}</div>
              <div className="text-xs text-[#57534E]">
                {booking.guestEmail} · {booking.guestPhone}
              </div>
              <div className="pt-2 flex items-center gap-2 text-xs text-[#1C1917]/85 tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-[#C4A46A]" />
                <span>
                  {booking.checkIn} ({hotel.checkInTime}) → {booking.checkOut} ({hotel.checkOutTime})
                </span>
              </div>
              {payment && (
                <div className="text-xs text-[#57534E]">
                  <strong>Payment Method:</strong> {payment.method} · Ref {payment.reference}
                </div>
              )}
            </div>
          </div>

          {/* Itemized Summary */}
          <div className="border border-[#E6DEC8] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#FAF8F4] border-b border-[#E6DEC8] text-xs font-semibold text-[#1C1917]">
              Tariff &amp; Tax Breakdown (GSTIN: {hotel.gstin})
            </div>
            <div className="p-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#262522]/75">
                  Room Tariff ({booking.nights} nights × {booking.roomCount} room)
                </span>
                <span className="tabular-nums font-medium">{formatINR(booking.pricing.roomSubtotal)}</span>
              </div>
              {booking.pricing.mealPlanTotal + booking.pricing.extrasTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#262522]/75">Meal Plan &amp; Add-on Services</span>
                  <span className="tabular-nums font-medium">
                    {formatINR(booking.pricing.mealPlanTotal + booking.pricing.extrasTotal)}
                  </span>
                </div>
              )}
              {booking.pricing.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Promotional Discount ({booking.couponCode})</span>
                  <span className="tabular-nums font-medium">-{formatINR(booking.pricing.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#262522]/75">GST ({booking.pricing.gstRate}%)</span>
                <span className="tabular-nums font-medium">{formatINR(booking.pricing.gstAmount)}</span>
              </div>
              <div className="pt-3 border-t border-[#EAE3D7] flex justify-between font-semibold text-base">
                <span>Total Reservation Value</span>
                <span className="font-serif text-xl text-[#542B32] tabular-nums">
                  {formatINR(booking.pricing.totalAmount)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-[#262522]/70">
                <span>Amount Paid</span>
                <span className="tabular-nums">{formatINR(booking.paidAmount)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 no-print">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDownloadInvoice}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#542B32] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download Invoice
              </button>
              <button
                type="button"
                onClick={() => openPrintableInvoiceWindow(buildBookingInvoice())}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#EAE3D7] text-[#262522] text-xs font-semibold rounded-md hover:bg-[#F8F5EF] cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Confirmation
              </button>
            </div>
            <Link
              to="/account/upcoming"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#542B32] hover:underline"
            >
              Manage My Booking <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
