import { setupError } from './util';

export const fail = (e) => setupError(e, 'Connections Services', 'phase22_connections_services.sql');
export const SLOTS = [['morning', 'Morning', '8 AM – 12 PM'], ['afternoon', 'Afternoon', '12 – 4 PM'], ['evening', 'Evening', '4 – 8 PM']];
export const SLOT_TEXT = Object.fromEntries(SLOTS.map(([id, l, t]) => [id, `${l} (${t})`]));
export const STATUS_TEXT = { requested: 'Finding a professional', assigned: 'Professional assigned', completed: 'Completed', cancelled: 'Cancelled' };
export const today = () => new Date().toISOString().slice(0, 10);
export const dayText = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const dur = (m) => (!m ? null : m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);