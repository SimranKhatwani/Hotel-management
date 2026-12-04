function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const EMAIL_TEMPLATES = {
  EMAIL_VERIFICATION: ({ name, verificationUrl, token }) => {
    const safeName = escapeHtml(name || 'Guest');
    const safeUrl = escapeHtml(verificationUrl || '');
    const safeToken = escapeHtml(token || '');
    return {
      subject: 'Verify your email address',
      text: `Hello ${name || 'Guest'}, please verify your email using this link: ${verificationUrl} (Token: ${token})`,
      html: `<p>Hello ${safeName},</p><p>Please verify your email address by opening <a href="${safeUrl}">this link</a>.</p><p>Token: <code>${safeToken}</code></p>`,
    };
  },

  PASSWORD_RESET: ({ name, resetUrl, token }) => {
    const safeName = escapeHtml(name || 'User');
    const safeUrl = escapeHtml(resetUrl || '');
    const safeToken = escapeHtml(token || '');
    return {
      subject: 'Reset your password',
      text: `Hello ${name || 'User'}, use this token to reset your password: ${token} (${resetUrl}). This link expires in 15 minutes.`,
      html: `<p>Hello ${safeName},</p><p>Reset your password via <a href="${safeUrl}">this link</a> (expires in 15 minutes).</p><p>Token: <code>${safeToken}</code></p>`,
    };
  },

  BOOKING_CONFIRMED: ({ bookingNumber, hotelName, checkIn, checkOut, totalAmount }) => ({
    subject: `Booking Confirmed - ${bookingNumber}`,
    text: `Your booking ${bookingNumber}${hotelName ? ` at ${hotelName}` : ''} is confirmed (${checkIn} to ${checkOut}). Total: ${totalAmount}.`,
    html: `<p>Your booking <strong>${escapeHtml(bookingNumber)}</strong> is confirmed.</p><p>Dates: ${escapeHtml(checkIn)} to ${escapeHtml(checkOut)}</p><p>Total: ${escapeHtml(totalAmount)}</p>`,
  }),

  BOOKING_CANCELLED: ({ bookingNumber, reason }) => ({
    subject: `Booking Cancelled - ${bookingNumber}`,
    text: `Your booking ${bookingNumber} has been cancelled.${reason ? ` Reason: ${reason}` : ''}`,
    html: `<p>Your booking <strong>${escapeHtml(bookingNumber)}</strong> has been cancelled.</p><p>${escapeHtml(reason || '')}</p>`,
  }),

  PAYMENT_CONFIRMED: ({ bookingNumber, amount, transactionId }) => ({
    subject: `Payment Receipt - ${bookingNumber}`,
    text: `Payment of ${amount} received for booking ${bookingNumber}. Transaction ID: ${transactionId}.`,
    html: `<p>Payment of <strong>${escapeHtml(amount)}</strong> received for booking <strong>${escapeHtml(bookingNumber)}</strong>.</p><p>Transaction ID: ${escapeHtml(transactionId)}</p>`,
  }),
};

export function renderEmailTemplate(templateName, data = {}) {
  const builder = EMAIL_TEMPLATES[templateName];
  if (builder) {
    return builder(data);
  }
  const title = data.title || 'Hotel Notification';
  const message = data.message || '';
  return {
    subject: title,
    text: message,
    html: `<p>${escapeHtml(message)}</p>`,
  };
}

export function renderSmsTemplate(templateName, data = {}) {
  switch (templateName) {
    case 'BOOKING_CONFIRMED':
      return `Booking ${data.bookingNumber} confirmed (${data.checkIn} to ${data.checkOut}). Total: ${data.totalAmount}.`;
    case 'BOOKING_CANCELLED':
      return `Booking ${data.bookingNumber} has been cancelled.${data.reason ? ` Reason: ${data.reason}` : ''}`;
    case 'GUEST_CHECK_IN':
      return `Welcome! Checked in for booking ${data.bookingNumber}. Enjoy your stay.`;
    case 'PAYMENT_CONFIRMED':
      return `Payment of ${data.amount} confirmed for booking ${data.bookingNumber} (Ref: ${data.transactionId}).`;
    default:
      return data.message || 'Hotel notification update.';
  }
}
