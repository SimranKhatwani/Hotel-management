export function sanitizeMobileNumber(value) {
  return String(value || '').replace(/\D/g, '').slice(-10);
}

export function isValidMobileNumber(value, { optional = false } = {}) {
  if (optional && !value) return true;
  return /^\d{10}$/.test(String(value || ''));
}