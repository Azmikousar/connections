// Only real web links (blocks javascript:, data:, etc.)
export function safeUrl(u) {
  if (!u) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : `https://${u}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export function setupError(error, what, file) {
  const m = (error && error.message) || '';
  if (/does not exist|schema cache|relation/i.test(m)) return `${what} is not set up yet. Run supabase/${file} in the Supabase SQL Editor.`;
  if (/duplicate key/i.test(m)) return 'You have already done that.';
  return m || 'Something went wrong.';
}

export const money = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// ISO -> value for <input type="datetime-local">
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const whenText = (iso) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
