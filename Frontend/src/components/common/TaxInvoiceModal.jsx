import React from 'react';
import { Download, Printer } from 'lucide-react';
import { Modal } from './Modal';
import StatusBadge from './StatusBadge';
import { formatINR } from '../../utils/hotelLogic';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPrintableInvoiceHtml({
  title = 'Tax Invoice',
  hotelName = 'Hotel Property',
  hotelAddress = '',
  hotelPhone = '',
  hotelEmail = '',
  gstin = '',
  invoiceNumber = '',
  bookingRef = '',
  ticketNumber = '',
  roomLabel = '',
  checkIn = '',
  checkOut = '',
  nights = '',
  guestName = 'Guest',
  guestEmail = '',
  guestPhone = '',
  paymentMethod = '',
  paymentStatus = '',
  issuedDate = new Date().toISOString().slice(0, 10),
  lineItems = [],
  subtotal = 0,
  serviceChargeRate = 0,
  serviceChargeAmount = 0,
  discountAmount = 0,
  gstRate = 12,
  gstAmount = 0,
  totalAmount = 0,
  paidAmount = 0,
  balanceDue = 0,
  sacCode = 'SAC 996311 · Hospitality Services',
}) {
  const halfRate = Number((gstRate / 2).toFixed(2));
  const cgst = Number((Number(gstAmount || 0) / 2).toFixed(2));
  const sgst = Number((Number(gstAmount || 0) - cgst).toFixed(2));

  const rowsHtml = lineItems
    .map(
      (line, idx) => `
      <tr>
        <td style="color:#78716C;text-align:center;">${idx + 1}</td>
        <td>
          <div style="font-weight:600;color:#1C1917;">${escapeHtml(line.title)}</div>
          ${line.subtitle ? `<div style="font-size:11px;color:#57534E;margin-top:2px;">${escapeHtml(line.subtitle)}</div>` : ''}
        </td>
        <td style="text-align:center;color:#44403C;">${escapeHtml(line.qtyLabel || '1')}</td>
        <td style="text-align:right;font-family:ui-monospace,monospace;font-weight:600;color:${Number(line.amount) < 0 ? '#047857' : '#1C1917'};">
          ${Number(line.amount) < 0 ? `-${formatINR(Math.abs(line.amount))}` : formatINR(line.amount)}
        </td>
      </tr>
    `
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — ${escapeHtml(invoiceNumber || bookingRef || 'Invoice')}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1C1917;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      border: 1px solid #DFD5C3;
      border-radius: 10px;
      overflow: hidden;
      background: #ffffff;
    }
    .band {
      background: #FAF8F4;
      border-bottom: 2px solid #542B32;
      padding: 24px 28px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
    }
    .brand-title {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 24px;
      font-weight: 700;
      color: #542B32;
      margin: 0;
    }
    .hotel-meta { font-size: 12px; color: #57534E; margin-top: 4px; line-height: 1.5; }
    .inv-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: #542B32;
      color: #F7EBCC;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
    .meta-right { text-align: right; font-size: 12px; color: #44403C; line-height: 1.65; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .section { padding: 20px 28px; }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      background: #FBF9F5;
      border: 1px solid #E6DEC8;
      border-radius: 8px;
      padding: 14px 18px;
      font-size: 12px;
      line-height: 1.6;
    }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #8A6A33; font-weight: 700; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12.5px; }
    thead th {
      background: #FAF8F4;
      border-top: 1px solid #E6DEC8;
      border-bottom: 1.5px solid #542B32;
      padding: 10px 8px;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #542B32;
      text-align: left;
    }
    tbody td { padding: 10px 8px; border-bottom: 1px solid #EFEAE0; vertical-align: top; }
    .summary-wrap { display: flex; justify-content: flex-end; margin-top: 18px; }
    .summary-box { width: 320px; border: 1px solid #E6DEC8; border-radius: 8px; overflow: hidden; font-size: 12.5px; }
    .sum-row { display: flex; justify-content: space-between; padding: 7px 14px; border-bottom: 1px solid #F0ECE3; }
    .sum-total { display: flex; justify-content: space-between; padding: 11px 14px; background: #542B32; color: #ffffff; font-weight: 700; font-size: 14px; }
    .footer {
      border-top: 1px solid #E6DEC8;
      background: #FAF8F4;
      padding: 16px 28px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11px;
      color: #57534E;
    }
    .sign { border-top: 1px solid #8A6A33; padding-top: 4px; font-weight: 600; color: #1C1917; min-width: 170px; text-align: center; }
    @media print {
      body { padding: 0; }
      .sheet { border: none; border-radius: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="band">
      <div>
        <h1 class="brand-title">${escapeHtml(hotelName)}</h1>
        <div class="hotel-meta">
          ${hotelAddress ? `${escapeHtml(hotelAddress)}<br/>` : ''}
          ${[hotelPhone ? `Tel: ${hotelPhone}` : '', hotelEmail].filter(Boolean).map(escapeHtml).join(' · ')}
          ${gstin ? `<br/><strong>GSTIN:</strong> <span class="mono">${escapeHtml(gstin)}</span>` : ''}
        </div>
      </div>
      <div class="meta-right">
        <span class="inv-badge">${escapeHtml(title)}</span>
        ${invoiceNumber ? `<div style="margin-top:8px;"><strong>Invoice No:</strong> <span class="mono">${escapeHtml(invoiceNumber)}</span></div>` : ''}
        ${bookingRef ? `<div><strong>Booking Ref:</strong> <span class="mono">${escapeHtml(bookingRef)}</span></div>` : ''}
        ${ticketNumber ? `<div><strong>Ticket Ref:</strong> <span class="mono">${escapeHtml(ticketNumber)}</span></div>` : ''}
        <div><strong>Issued:</strong> ${escapeHtml(issuedDate)}</div>
      </div>
    </div>

    <div class="section">
      <div class="grid-2">
        <div>
          <div class="label">Billed To</div>
          <div style="font-weight:700;font-size:13.5px;color:#1C1917;">${escapeHtml(guestName)}</div>
          ${guestEmail ? `<div>${escapeHtml(guestEmail)}</div>` : ''}
          ${guestPhone ? `<div>Mobile: ${escapeHtml(guestPhone)}</div>` : ''}
        </div>
        <div>
          <div class="label">Stay &amp; Settlement Summary</div>
          ${roomLabel ? `<div><strong>Room / Suite:</strong> ${escapeHtml(roomLabel)}</div>` : ''}
          ${checkIn && checkOut ? `<div><strong>Stay Dates:</strong> ${escapeHtml(checkIn)} → ${escapeHtml(checkOut)}${nights ? ` (${escapeHtml(nights)} night(s))` : ''}</div>` : ''}
          <div><strong>Payment Method:</strong> ${escapeHtml(paymentMethod || 'Folio / Confirmed')} · <strong>Status:</strong> ${escapeHtml(paymentStatus || 'PAID')}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:42px;text-align:center;">#</th>
            <th>Description</th>
            <th style="width:90px;text-align:center;">Qty</th>
            <th style="width:130px;text-align:right;">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="summary-wrap">
        <div class="summary-box">
          <div class="sum-row"><span>Taxable Subtotal</span><span class="mono">${formatINR(subtotal)}</span></div>
          ${Number(serviceChargeAmount) > 0 ? `<div class="sum-row"><span>Service Charge (${serviceChargeRate}%)</span><span class="mono">${formatINR(serviceChargeAmount)}</span></div>` : ''}
          ${Number(discountAmount) > 0 ? `<div class="sum-row" style="color:#047857;"><span>Promotional Discount</span><span class="mono">-${formatINR(discountAmount)}</span></div>` : ''}
          <div class="sum-row"><span>CGST (${halfRate}%)</span><span class="mono">${formatINR(cgst)}</span></div>
          <div class="sum-row"><span>SGST (${halfRate}%)</span><span class="mono">${formatINR(sgst)}</span></div>
          <div class="sum-total"><span>Grand Total</span><span class="mono">${formatINR(totalAmount)}</span></div>
          ${paidAmount > 0 || balanceDue > 0 ? `
            <div class="sum-row"><span>Amount Paid</span><span class="mono" style="color:#047857;">${formatINR(paidAmount)}</span></div>
            <div class="sum-row" style="border-bottom:none;font-weight:600;"><span>Balance Due</span><span class="mono">${formatINR(balanceDue)}</span></div>
          ` : ''}
        </div>
      </div>
    </div>

    <div class="footer">
      <div>
        <div><strong>${escapeHtml(sacCode)}</strong></div>
        <div>This is a computer-generated GST tax invoice. Thank you for staying with ${escapeHtml(hotelName)}.</div>
      </div>
      <div class="sign">Authorised Signatory</div>
    </div>
  </div>
</body>
</html>`;
}

export function openPrintableInvoiceWindow(invoiceProps) {
  const html = buildPrintableInvoiceHtml(invoiceProps);
  const win = window.open('', '_blank', 'width=900,height=850');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 180);
}

export function downloadInvoiceHtml(invoiceProps, filename = 'Tax-Invoice.html') {
  const html = buildPrintableInvoiceHtml(invoiceProps);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function TaxInvoiceModal({ open, onClose, invoice }) {
  if (!open || !invoice) return null;

  const {
    title = 'Tax Invoice',
    hotelName,
    hotelAddress,
    hotelPhone,
    hotelEmail,
    gstin,
    invoiceNumber,
    bookingRef,
    ticketNumber,
    roomLabel,
    checkIn,
    checkOut,
    nights,
    guestName,
    guestEmail,
    guestPhone,
    paymentMethod,
    paymentStatus,
    issuedDate,
    lineItems = [],
    subtotal = 0,
    serviceChargeRate = 0,
    serviceChargeAmount = 0,
    discountAmount = 0,
    gstRate = 12,
    gstAmount = 0,
    totalAmount = 0,
    paidAmount = 0,
    balanceDue = 0,
  } = invoice;

  const halfRate = Number((gstRate / 2).toFixed(2));
  const cgst = Number((Number(gstAmount || 0) / 2).toFixed(2));
  const sgst = Number((Number(gstAmount || 0) - cgst).toFixed(2));
  const fileSafeRef = String(invoiceNumber || bookingRef || 'Invoice').replace(/[^a-zA-Z0-9-_]/g, '-');

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={invoiceNumber || bookingRef || ''} size="lg">
      <div className="space-y-5 text-sm">
        {/* Letterhead */}
        <div className="rounded-xl border border-[#DFD5C3] bg-[#FAF8F4] p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-b-[#542B32]">
          <div>
            <h3 className="font-serif text-2xl text-[#542B32] font-semibold">{hotelName}</h3>
            {hotelAddress && <p className="text-xs text-[#57534E] mt-1">{hotelAddress}</p>}
            {(hotelPhone || hotelEmail || gstin) && (
              <p className="text-xs text-[#57534E] mt-0.5 space-x-2">
                {hotelPhone && <span>Tel: {hotelPhone}</span>}
                {hotelEmail && <span>· {hotelEmail}</span>}
                {gstin && <span className="font-mono font-semibold text-[#1C1917]">· GSTIN: {gstin}</span>}
              </p>
            )}
          </div>
          <div className="sm:text-right space-y-1 text-xs">
            <div><StatusBadge status={paymentStatus || 'Paid'} /></div>
            {invoiceNumber && <div className="font-mono text-[#1C1917] font-semibold">Invoice: {invoiceNumber}</div>}
            {bookingRef && <div className="font-mono text-[#542B32]">Booking Ref: {bookingRef}</div>}
            {ticketNumber && <div className="font-mono text-[#57534E]">Ticket: {ticketNumber}</div>}
            {issuedDate && <div className="text-[#57534E]">Date: {issuedDate}</div>}
          </div>
        </div>

        {/* Billed To & Stay Summary */}
        <div className="grid sm:grid-cols-2 gap-4 rounded-xl border border-[#E6DEC8] bg-[#FBF9F5] p-4 text-xs">
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A6A33]">Billed To</div>
            <div className="text-sm font-semibold text-[#1C1917]">{guestName || 'Guest'}</div>
            {guestEmail && <div className="text-[#57534E]">{guestEmail}</div>}
            {guestPhone && <div className="text-[#57534E]">Mobile: {guestPhone}</div>}
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A6A33]">Stay &amp; Payment Details</div>
            {roomLabel && <div className="text-[#1C1917]"><strong>Room / Suite:</strong> {roomLabel}</div>}
            {checkIn && checkOut && (
              <div className="text-[#57534E]">
                <strong>Stay:</strong> {checkIn} → {checkOut}{nights ? ` (${nights} night(s))` : ''}
              </div>
            )}
            <div className="text-[#57534E]">
              <strong>Method:</strong> {paymentMethod || 'Folio'} · <strong>Status:</strong> {paymentStatus || 'PAID'}
            </div>
          </div>
        </div>

        {/* Itemized Table */}
        <div className="rounded-xl border border-[#E6E0D4] overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#FAF8F4] border-b border-[#542B32] text-[10px] uppercase tracking-[0.1em] text-[#542B32]">
              <tr>
                <th className="py-2.5 px-3 text-center w-10">#</th>
                <th className="py-2.5 px-3 text-left">Description</th>
                <th className="py-2.5 px-3 text-center w-20">Qty</th>
                <th className="py-2.5 px-3 text-right w-32">Amount (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0]">
              {lineItems.map((line, idx) => (
                <tr key={`${line.title}-${idx}`}>
                  <td className="py-2.5 px-3 text-center text-[#78716C]">{idx + 1}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-[#1C1917]">{line.title}</div>
                    {line.subtitle && <div className="text-[11px] text-[#57534E]">{line.subtitle}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-center text-[#44403C]">{line.qtyLabel || '1'}</td>
                  <td className={`py-2.5 px-3 text-right font-mono font-semibold ${Number(line.amount) < 0 ? 'text-emerald-700' : 'text-[#1C1917]'}`}>
                    {Number(line.amount) < 0 ? `-${formatINR(Math.abs(line.amount))}` : formatINR(line.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Tax & Grand Total Summary */}
        <div className="flex justify-end">
          <div className="w-full sm:w-80 rounded-xl border border-[#E6DEC8] overflow-hidden text-xs">
            <div className="flex justify-between px-4 py-2 border-b border-[#F0ECE3]">
              <span className="text-[#57534E]">Taxable Subtotal</span>
              <span className="font-mono font-medium">{formatINR(subtotal)}</span>
            </div>
            {Number(serviceChargeAmount) > 0 && (
              <div className="flex justify-between px-4 py-2 border-b border-[#F0ECE3]">
                <span className="text-[#57534E]">Service Charge ({serviceChargeRate}%)</span>
                <span className="font-mono font-medium">{formatINR(serviceChargeAmount)}</span>
              </div>
            )}
            {Number(discountAmount) > 0 && (
              <div className="flex justify-between px-4 py-2 border-b border-[#F0ECE3] text-emerald-700">
                <span>Discount</span>
                <span className="font-mono">-{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between px-4 py-2 border-b border-[#F0ECE3]">
              <span className="text-[#57534E]">CGST ({halfRate}%)</span>
              <span className="font-mono">{formatINR(cgst)}</span>
            </div>
            <div className="flex justify-between px-4 py-2 border-b border-[#F0ECE3]">
              <span className="text-[#57534E]">SGST ({halfRate}%)</span>
              <span className="font-mono">{formatINR(sgst)}</span>
            </div>
            <div className="flex justify-between px-4 py-3 bg-[#542B32] text-white font-semibold text-sm">
              <span>Grand Total</span>
              <span className="font-mono">{formatINR(totalAmount)}</span>
            </div>
            {(paidAmount > 0 || balanceDue > 0) && (
              <>
                <div className="flex justify-between px-4 py-2 border-b border-[#F0ECE3]">
                  <span className="text-[#57534E]">Amount Paid</span>
                  <span className="font-mono text-emerald-700 font-semibold">{formatINR(paidAmount)}</span>
                </div>
                <div className="flex justify-between px-4 py-2 bg-[#FAF8F4] font-semibold">
                  <span>Balance Due</span>
                  <span className="font-mono text-[#542B32]">{formatINR(balanceDue)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-2 border-t border-[#E6E0D4] pt-4">
          <button
            type="button"
            onClick={() => openPrintableInvoiceWindow(invoice)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#E6E0D4] rounded-lg hover:bg-[#FAF8F4] cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print A4 Invoice
          </button>
          <button
            type="button"
            onClick={() => downloadInvoiceHtml(invoice, `Tax-Invoice-${fileSafeRef}.html`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#542B32] hover:bg-[#3F1F25] text-white rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download Invoice
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
