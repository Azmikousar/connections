import { setupError } from './util';

export const fail = (e) => setupError(e, 'Home Services', 'phase22_connections_services.sql and phase23_pro_earnings.sql');
export const SLOTS = [['morning', 'Morning', '8 AM – 12 PM'], ['afternoon', 'Afternoon', '12 – 4 PM'], ['evening', 'Evening', '4 – 8 PM']];
export const SLOT_TEXT = Object.fromEntries(SLOTS.map(([id, l, t]) => [id, `${l} (${t})`]));
export const STATUS_TEXT = { requested: 'Finding a professional', assigned: 'Professional assigned', in_progress: 'Service in progress', completed: 'Completed', cancelled: 'Cancelled' };
export const today = () => new Date().toISOString().slice(0, 10);
export const dayText = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const dur = (m) => (!m ? null : m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

export const STEPS = ['Booking Received', 'Accepted', 'Service In Progress', 'Service Completed', 'Completion Verification Pending', 'Earnings Pending', 'Available for Payout', 'Payout Processing', 'Paid'];
/* b = booking row, e = its cs_earnings row (may be missing). Returns the index into STEPS, or -1 */
export function stepOf(b, e) {
  if (b.status === 'requested') return 0;
  if (b.status === 'assigned') return 1;
  if (b.status === 'in_progress') return 2;
  if (b.status !== 'completed') return -1;
  if (!b.verified_at) return 4;
  if (!e) return 5;
  if (e.state === 'paid') return 8;
  if (e.state === 'processing') return 7;
  return e.available_on && new Date(e.available_on) <= new Date() ? 6 : 5;
}
export const shortId = (id) => String(id).slice(0, 8).toUpperCase();
export const dateText = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const pctText = (n) => `${Number(n)}%`;