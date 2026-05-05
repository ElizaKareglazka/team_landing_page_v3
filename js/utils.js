/* ═══════════════════════════════════════════
   utils.js — Pure helpers (escape, avatars, dates)
   No DOM wiring, no side effects.
   ═══════════════════════════════════════════ */

/**
 * Escape text for safe insertion into HTML as text content.
 * Covers &, <, >, ", ', / — protects against breaking out of a text context
 * or injecting attribute-closing quotes.
 */
function escapeHtml(v) {
  if (v == null) return '';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Escape a value intended to appear inside a double-quoted HTML attribute.
 * Same set as escapeHtml; kept separate for intent clarity at call sites.
 */
function escapeAttr(v) {
  return escapeHtml(v);
}

/**
 * Escape a value used as a URL. Strips dangerous schemes (javascript:, data:, vbscript:)
 * and falls back to '#' if the value looks unsafe.
 */
function escapeUrl(v) {
  const s = String(v ?? '').trim();
  if (/^(javascript|data|vbscript):/i.test(s)) return '#';
  return escapeAttr(s);
}

/**
 * Generate initials from a full name.
 * "Алексей Петров" → "АП"
 */
function getInitials(name) {
  return name
    .split(' ')
    .map(w => w.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/**
 * Create an avatar fallback element with initials.
 */
function createAvatarFallback(name) {
  const div = document.createElement('div');
  div.className = 'avatar-fallback';
  div.textContent = getInitials(name);
  return div;
}

/**
 * Create a photo element with fallback to initials avatar on error or empty src.
 */
function createPhotoElement(src, name) {
  if (src && src.trim() !== '') {
    const img = document.createElement('img');
    img.src = src;
    img.alt = name;
    img.loading = 'lazy';
    img.onerror = function () {
      this.replaceWith(createAvatarFallback(name));
    };
    return img;
  }
  return createAvatarFallback(name);
}

/**
 * Russian short month names (index 0 = Jan).
 */
const monthNames = [
  'Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн',
  'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'
];

/**
 * Format "YYYY-MM" → "МММ YYYY"
 */
function formatMonth(dateStr) {
  const [year, month] = dateStr.split('-');
  return `${monthNames[parseInt(month) - 1]} ${year}`;
}

/**
 * Parse "YYYY-MM" → Date (first of month).
 */
function parseMonth(dateStr) {
  const [year, month] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, 1);
}
