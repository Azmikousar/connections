import { useState } from 'react';
import { CalendarDays, Phone, Eye, EyeOff, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import Avatar from '../Avatar';
import { SLOTS, today } from '../../lib/cs';

/* One card design for "My Jobs" (professional) and "My Bookings" (client) */
export function JobCard({ icon, avatar, name, tone = 'pending', status, lines, service, price, when, phone, actions, details, extra }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="cs-job">
      <div className="cs-job-main">
        {icon ? <span className="cs-job-ic">{icon}</span> : <Avatar url={avatar} name={name || '?'} />}
        <div className={`cs-job-who ${icon ? 'plain' : ''}`}><b>{name}</b>{lines}</div>
        <div className="cs-job-side">
          <span className={`cs-pill ${tone}`}>{status}</span>
          <div className="cs-job-actions">
            <button className="ghost" onClick={() => setOpen(!open)}>{open ? <EyeOff size={15} /> : <Eye size={15} />} {open ? 'Hide Details' : 'View Details'}</button>
            {actions}
          </div>
        </div>
      </div>
      <div className="cs-job-svc"><b>{service}</b>{price ? <b className="p">{price}</b> : null}</div>
      <div className="cs-job-meta">
        <span><CalendarDays size={14} /> {when}</span>
        {phone && <span><Phone size={14} /> {phone}</span>}
      </div>
      {extra}
      {open && <div className="cs-job-details">{details}</div>}
    </article>
  );
}

/* Month calendar for picking a booking date */
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export function Calendar({ value, onChange }) {
  const t = today();
  const init = value ? new Date(`${value}T00:00:00`) : new Date();
  const [ym, setYm] = useState([init.getFullYear(), init.getMonth()]);
  const [y, m] = ym;
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const tm = new Date(`${t}T00:00:00`);
  const canPrev = y > tm.getFullYear() || (y === tm.getFullYear() && m > tm.getMonth());
  const go = (d) => { const n = new Date(y, m + d, 1); setYm([n.getFullYear(), n.getMonth()]); };
  return (
    <div className="cs-cal">
      <div className="cs-cal-h">
        <button type="button" onClick={() => go(-1)} disabled={!canPrev} aria-label="Previous month"><ChevronLeft size={18} /></button>
        <b>{new Date(y, m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</b>
        <button type="button" onClick={() => go(1)} aria-label="Next month"><ChevronRight size={18} /></button>
      </div>
      <div className="cs-cal-g">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <i key={d} className="w">{d}</i>)}
        {cells.map((d, i) => {
          if (!d) return <i key={`e${i}`} />;
          const v = iso(y, m, d);
          const past = v < t;
          return <button type="button" key={v} disabled={past} className={`${v === value ? 'on' : ''} ${v === t ? 'today' : ''}`} onClick={() => onChange(v)}>{d}</button>;
        })}
      </div>
    </div>
  );
}

export function SlotPicker({ value, onChange }) {
  return (
    <div className="cs-slots">
      {SLOTS.map(([id, l, t]) => <button type="button" key={id} className={value === id ? 'on' : ''} onClick={() => onChange(id)}><Clock size={16} /><span><b>{l}</b><small>{t}</small></span></button>)}
    </div>
  );
}