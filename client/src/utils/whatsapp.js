/**
 * Normalizes a WhatsApp phone number to E.164 digits without a leading '+'
 * and builds a https://wa.me/ click-to-chat URL with an optional pre-filled message.
 */
export function normalizeWhatsAppDigits(rawNumber) {
  if (!rawNumber) return null;
  let digits = String(rawNumber).replace(/[^\d]/g, '').replace(/^0+/, '');
  if (/^[6-9]\d{9}$/.test(digits)) {
    digits = `91${digits}`;
  }
  if (!/^[1-9]\d{7,14}$/.test(digits)) {
    return null;
  }
  return digits;
}

export function buildWhatsAppUrl(rawNumber, message = '') {
  const digits = normalizeWhatsAppDigits(rawNumber);
  if (!digits) return null;
  const trimmedMsg = String(message || '').trim();
  if (!trimmedMsg) {
    return `https://wa.me/${digits}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(trimmedMsg)}`;
}
