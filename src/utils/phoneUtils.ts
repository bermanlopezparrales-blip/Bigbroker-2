/**
 * Phone formatting and WhatsApp utilities for Costa Rica & international numbers.
 * Prevents the common bug where country code 506 is prepended multiple times (e.g., 506506...).
 */

export function cleanPhoneDigits(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

/**
 * Normalizes a phone number for WhatsApp URLs (`https://wa.me/<number>`).
 * - Never prepends 506 if 506 is already present.
 * - Handles Costa Rica 8-digit numbers by adding 506.
 * - Handles international numbers gracefully.
 */
export function formatWhatsAppPhone(phone?: string | null): string {
  if (!phone) return '';
  let digits = cleanPhoneDigits(phone);
  if (!digits) return '';

  // Strip leading 00 if typed as international prefix (e.g. 00506...)
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Prevent duplicate 506506... when +506 was already included by UI
  while (digits.startsWith('506506') && digits.length >= 14) {
    digits = digits.slice(3);
  }

  // 1. If it already starts with Costa Rica code 506 and has 11 digits (e.g., 506 8888 8888)
  if (digits.startsWith('506') && digits.length === 11) {
    return digits;
  }

  // 2. If it is an 8-digit Costa Rica number (e.g., 88888888, 22223333, 70255586)
  if (digits.length === 8) {
    return `506${digits}`;
  }

  // 3. If it has 506 and 10+ digits
  if (digits.startsWith('506') && digits.length >= 10) {
    return digits;
  }

  // 4. If it has international code (10+ digits without 506, e.g. +1 US or +52 Mexico)
  if (digits.length >= 10) {
    return digits;
  }

  // 5. Fallback: prepend 506 if non-empty
  return `506${digits}`;
}

/**
 * Generates a valid api.whatsapp.com/send URL with clean phone and encoded message.
 * Uses api.whatsapp.com/send instead of wa.me so 4-byte UTF-8 emojis and accents
 * survive redirects on WhatsApp Desktop / Web / Mobile without turning into replacement chars.
 */
export function buildWhatsAppUrl(phone?: string | null, text?: string): string {
  const targetPhone = formatWhatsAppPhone(phone);
  const encodedText = text ? encodeURIComponent(text) : '';

  if (!targetPhone) {
    return encodedText
      ? `https://api.whatsapp.com/send?text=${encodedText}`
      : `https://api.whatsapp.com/send`;
  }

  return encodedText
    ? `https://api.whatsapp.com/send?phone=${targetPhone}&text=${encodedText}`
    : `https://api.whatsapp.com/send?phone=${targetPhone}`;
}

/**
 * Formats a phone number for display (e.g. +506 8888-8888)
 */
export function formatPhoneDisplay(phone?: string | null): string {
  if (!phone) return '—';
  const digits = cleanPhoneDigits(phone);
  if (!digits) return phone;

  if (digits.length === 8) {
    return `+506 ${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  if (digits.startsWith('506') && digits.length === 11) {
    const local = digits.slice(3);
    return `+506 ${local.slice(0, 4)}-${local.slice(4)}`;
  }

  return `+${digits}`;
}

/**
 * Abre una URL de WhatsApp (https://wa.me/...) de forma instantánea y segura
 * tanto en teléfonos móviles (iOS / Android / PWA instalada) como en navegadores de escritorio,
 * evitando el bloqueo de popups asíncronos.
 */
export function openWhatsAppUrl(waUrl: string): void {
  if (!waUrl || typeof window === 'undefined') return;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const isStandalone =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((window.navigator as any)?.standalone);

  if (isMobile || isStandalone) {
    try {
      window.location.href = waUrl;
      return;
    } catch (_) {}
  }

  try {
    const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (win) return;
  } catch (_) {}

  try {
    const a = document.createElement('a');
    a.href = waUrl;
    a.target = isMobile ? '_top' : '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    window.location.href = waUrl;
  }
}
