// Formatting helpers shared by every view: money, percentages, dates and safe HTML text.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function money(amount) {
  const cents = Math.round(amount * 100);
  const whole = Math.floor(cents / 100).toLocaleString('en-US');
  return cents % 100 === 0 ? `$${whole}` : `$${whole}.${String(cents % 100).padStart(2, '0')}`;
}

export function percentOff(sale, reference) {
  return Math.round((1 - sale / reference) * 100);
}

// "2026-10-14" -> "Oct 14, 2026"
export function dayLabel(isoDay) {
  const [year, month, day] = isoDay.slice(0, 10).split('-').map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

// "2026-10-14" -> "Oct 2026"
export function monthLabel(isoDay) {
  const [year, month] = isoDay.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

// "2026-11-28T13:05:22.000Z" -> "Nov 28, 13:05 UTC"
export function checkedLabel(isoTime) {
  const [, month, day] = isoTime.slice(0, 10).split('-').map(Number);
  return `${MONTHS[month - 1]} ${day}, ${isoTime.slice(11, 16)} UTC`;
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

export function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
