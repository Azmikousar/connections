import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Home, Heart, Bug, Paintbrush, Wrench, Sparkles, Scissors, Search, ArrowLeft, ChevronRight, X, Star,
  BadgeCheck, MapPin, CalendarDays, Phone, Plus, Trash2, Building2, Hand, ClipboardList, Hammer,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { setupError, money } from '../../lib/util';

const fail = (e) => setupError(e, 'Home Services', 'phase21_home_services.sql');
const ICONS = { 'home-help': Home, 'womens-spa': Heart, 'cleaning-pest': Bug, mehndi: Hand, makeup: Scissors, painting: Paintbrush, 'deep-clean': Sparkles, repairs: Wrench };
const SLOTS = [['morning', 'Morning', '8 AM – 12 PM'], ['afternoon', 'Afternoon', '12 – 4 PM'], ['evening', 'Evening', '4 – 8 PM']];
const SLOT_TEXT = Object.fromEntries(SLOTS.map(([id, label, t]) => [id, `${label} (${t})`]));
const STATUS_TEXT = { requested: 'Requested', accepted: 'Accepted', declined: 'Declined', completed: 'Completed', cancelled: 'Cancelled' };
const today = () => new Date().toISOString().slice(0, 10);
const dayText = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const dur = (m) => (!m ? null : m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

/* ---------- Booking modal ---------- */
function BookModal({ offer, svcName, user, name, onClose, onDone }) {
  const [f, setF] = useState({ name: name || '', phone: '', address: '', date: today(), slot: 'morning', notes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const { error } = await supabase.rpc('hs_book', { p_offer: offer.id, p_name: f.name, p_phone: f.phone, p_address: f.address, p_date: f.date, p_slot: f.slot, p_notes: f.notes });
    setBusy(false);
    if (error) setErr(fail(error));
    else onDone();
  };
  return (
    <div className="d-overlay center" onClick={onClose}>
      <form className="d-sheet form hs-book" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="d-sheet-head">
          <h3>Book {svcName}</h3>
          <button type="button" className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="d-sub">{offer.business?.name} · {money(offer.price)}{offer.duration_min ? ` · ${dur(offer.duration_min)}` : ''}</p>
        <label className="d-field"><span>Your name</span><input value={f.name} onChange={set('name')} required maxLength={80} /></label>
        <label className="d-field"><span>Phone number</span><input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} required placeholder="So the provider can reach you" /></label>
        <label className="d-field"><span>Address for the service</span><textarea rows={2} value={f.address} onChange={set('address')} required minLength={5} maxLength={400} placeholder="House no., street, area, city" /></label>
        <div className="hs-two">
          <label className="d-field"><span>Date</span><input type="date" min={today()} value={f.date} onChange={set('date')} required /></label>
          <label className="d-field"><span>Time slot</span>
            <select value={f.slot} onChange={set('slot')}>{SLOTS.map(([id, label, t]) => <option key={id} value={id}>{label} · {t}</option>)}</select></label>
        </div>
        <label className="d-field"><span>Notes (optional)</span><textarea rows={2} value={f.notes} onChange={set('notes')} maxLength={500} placeholder="Anything the provider should know" /></label>
        <p className="d-note">Pay the provider directly after the service (cash or UPI). The price shown is set by the provider.</p>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Booking…' : `Request booking · ${money(offer.price)}`}</button>
      </form>
    </div>
  );
}

/* ---------- Providers for one service ---------- */
function ServicePage({ svc, cat, offers, user, name, onBack, onOpenBusiness, onToast, goBookings }) {
  const [book, setBook] = useState(null);
  const list = offers.filter((o) => o.service_id === svc.id).sort((a, b) => Number(a.price) - Number(b.price));
  return (
    <div className="hs-page">
      <button className="hs-back" onClick={onBack}><ArrowLeft size={18} /> {cat?.name}</button>
      <h2 className="hs-h2">{svc.name}</h2>
      {list.length === 0 && <div className="d-empty"><Wrench size={22} /><p>No providers for this service yet. If you offer it, add it from the Provide tab.</p></div>}
      <div className="hs-list">
        {list.map((o) => {
          const own = o.business?.owner_id === user.id;
          return (
            <article className="hs-offer" key={o.id}>
              <div className="hs-offer-top">
                <span className="hs-logo">{o.business?.logo_url ? <img src={o.business.logo_url} alt="" /> : <Building2 size={20} />}</span>
                <div className="hs-offer-main">
                  <button className="hs-bizname" onClick={() => onOpenBusiness(o.business.id)}>{o.business?.name} {o.business?.verified && <BadgeCheck size={14} />}</button>
                  <small>
                    {o.business?.rating_count > 0 ? <><Star size={12} fill="currentColor" /> {Number(o.business.rating_avg).toFixed(1)} ({o.business.rating_count}) · </> : null}
                    {dur(o.duration_min) || 'Duration varies'}
                  </small>
                </div>
                <b className="hs-price">{money(o.price)}</b>
              </div>
              {o.note && <p className="hs-note">{o.note}</p>}
              <button className="hs-bookbtn" disabled={own} onClick={() => setBook(o)}>{own ? 'Your own service' : 'Book now'}</button>
            </article>
          );
        })}
      </div>
      {book && <BookModal offer={book} svcName={svc.name} user={user} name={name} onClose={() => setBook(null)} onDone={() => { setBook(null); onToast('Booking requested'); goBookings(); }} />}
    </div>
  );
}

/* ---------- Book tab ---------- */
function Browse({ cats, svcs, offers, user, name, onOpenBusiness, onToast, goBookings }) {
  const [q, setQ] = useState('');
  const [catId, setCatId] = useState(null);
  const [svcId, setSvcId] = useState(null);

  const catOf = (id) => cats.find((c) => c.id === id);
  const stat = useMemo(() => {
    const m = {};
    offers.forEach((o) => {
      const s = (m[o.service_id] = m[o.service_id] || { n: 0, min: Infinity });
      s.n += 1;
      s.min = Math.min(s.min, Number(o.price));
    });
    return m;
  }, [offers]);

  const svc = svcs.find((s) => s.id === svcId);
  if (svc) return <ServicePage svc={svc} cat={catOf(svc.category_id)} offers={offers} user={user} name={name} onBack={() => setSvcId(null)} onOpenBusiness={onOpenBusiness} onToast={onToast} goBookings={goBookings} />;

  const term = q.trim().toLowerCase();
  const Row = ({ s, showCat }) => {
    const st = stat[s.id];
    return (
      <button className="hs-svc" onClick={() => setSvcId(s.id)}>
        <div><b>{s.name}</b><small>{showCat ? `${catOf(s.category_id)?.name} · ` : ''}{st ? `${st.n} provider${st.n === 1 ? '' : 's'} · from ${money(st.min)}` : 'No providers yet'}</small></div>
        <ChevronRight size={18} />
      </button>
    );
  };

  return (
    <div className="hs-page">
      <label className="hs-search"><Search size={19} /><input placeholder="Search for a service" value={q} onChange={(e) => setQ(e.target.value)} /></label>

      {term ? (
        <div className="hs-list">
          {svcs.filter((s) => s.name.toLowerCase().includes(term) || catOf(s.category_id)?.name.toLowerCase().includes(term)).map((s) => <Row key={s.id} s={s} showCat />)}
          {svcs.every((s) => !s.name.toLowerCase().includes(term) && !catOf(s.category_id)?.name.toLowerCase().includes(term)) && <div className="d-empty"><Search size={22} /><p>No service matches “{q}”.</p></div>}
        </div>
      ) : catId ? (
        <>
          <button className="hs-back" onClick={() => setCatId(null)}><ArrowLeft size={18} /> All services</button>
          <h2 className="hs-h2">{catOf(catId)?.name}</h2>
          <p className="d-sub">{catOf(catId)?.tagline}</p>
          <div className="hs-list">{svcs.filter((s) => s.category_id === catId).map((s) => <Row key={s.id} s={s} />)}</div>
        </>
      ) : (
        <>
          <h2 className="hs-h2">What do you need?</h2>
          <div className="hs-cats">
            {cats.map((c) => {
              const Ic = ICONS[c.slug] || Wrench;
              return <button key={c.id} onClick={() => setCatId(c.id)}><span><Ic size={26} /></span>{c.name}</button>;
            })}
          </div>
          <p className="d-note">Prices are set by each provider. You pay the provider directly after the service.</p>
        </>
      )}
    </div>
  );
}

/* ---------- My bookings (customer) ---------- */
function MyBookings({ user, onToast }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('hs_bookings').select('*, business:businesses(name,logo_url)').eq('customer_id', user.id).order('created_at', { ascending: false }).limit(100);
    if (error) setErr(fail(error)); else { setErr(''); setRows(data || []); }
  }, [user.id]);
  useEffect(() => { load(); }, [load]);
  const cancel = async (b) => {
    if (!window.confirm('Cancel this booking?')) return;
    const { error } = await supabase.rpc('hs_set_status', { p_id: b.id, p_status: 'cancelled' });
    if (error) setErr(fail(error)); else { onToast('Booking cancelled'); load(); }
  };
  return (
    <div className="hs-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><ClipboardList size={22} /><p>No bookings yet. Pick a service from the Book tab.</p></div>}
      {(rows || []).map((b) => (
        <article className="hs-bk" key={b.id}>
          <div className="hs-bk-top"><b>{b.service_name}</b><span className={`hs-st s-${b.status}`}>{STATUS_TEXT[b.status]}</span></div>
          <p><Building2 size={14} /> {b.business?.name}</p>
          <p><CalendarDays size={14} /> {dayText(b.scheduled_date)} · {SLOT_TEXT[b.slot]}</p>
          <p><MapPin size={14} /> {b.address}</p>
          <div className="hs-bk-foot"><b>{money(b.price)}</b>{['requested', 'accepted'].includes(b.status) && <button onClick={() => cancel(b)}>Cancel</button>}</div>
        </article>
      ))}
    </div>
  );
}

/* ---------- Provide tab (businesses) ---------- */
function Provide({ user, cats, svcs, onToast, onChanged }) {
  const [biz, setBiz] = useState([]);
  const [mine, setMine] = useState([]);
  const [reqs, setReqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ business_id: '', cat: '', service_id: '', price: '', duration_min: '', note: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const b = await supabase.from('businesses').select('id,name').eq('owner_id', user.id).order('created_at');
    if (b.error) { setLoading(false); return setErr(fail(b.error)); }
    setBiz(b.data || []);
    const ids = (b.data || []).map((x) => x.id);
    if (!ids.length) { setLoading(false); return; }
    const [o, r] = await Promise.all([
      supabase.from('hs_offers').select('*, service:hs_services(name)').in('business_id', ids).order('created_at', { ascending: false }),
      supabase.from('hs_bookings').select('*').in('business_id', ids).order('created_at', { ascending: false }).limit(100),
    ]);
    setLoading(false);
    const bad = [o, r].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setMine(o.data || []);
    setReqs(r.data || []);
  }, [user.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (biz.length && !f.business_id) setF((x) => ({ ...x, business_id: biz[0].id })); }, [biz, f.business_id]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const taken = new Set(mine.filter((o) => o.business_id === f.business_id).map((o) => o.service_id));
  const choices = svcs.filter((s) => s.category_id === f.cat && !taken.has(s.id));

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('hs_offers').insert({
      business_id: f.business_id, service_id: f.service_id, price: Number(f.price),
      duration_min: f.duration_min ? Number(f.duration_min) : null, note: f.note.trim() || null,
    });
    setBusy(false);
    if (error) return setErr(fail(error));
    onToast('Service added');
    setF({ ...f, service_id: '', price: '', duration_min: '', note: '' });
    setOpen(false);
    load();
    onChanged();
  };
  const patch = async (o, p) => {
    const { error } = await supabase.from('hs_offers').update(p).eq('id', o.id);
    if (error) setErr(fail(error)); else { load(); onChanged(); }
  };
  const editPrice = (o) => {
    const v = window.prompt('New price in ₹', String(o.price));
    if (v == null) return;
    const n = Number(v);
    if (!(n > 0)) return setErr('Enter a price above 0.');
    patch(o, { price: n });
  };
  const remove = async (o) => {
    if (!window.confirm(`Stop offering ${o.service?.name}?`)) return;
    await supabase.from('hs_offers').delete().eq('id', o.id);
    load();
    onChanged();
  };
  const setStatus = async (b, status) => {
    const { error } = await supabase.rpc('hs_set_status', { p_id: b.id, p_status: status });
    if (error) setErr(fail(error)); else load();
  };
  const bizName = (id) => biz.find((x) => x.id === id)?.name;

  if (loading) return <p className="d-sub">Loading…</p>;
  if (!biz.length) return <div className="d-empty"><Building2 size={22} /><p>Create a business first (My Business). Then you can list the home services you offer here.</p>{err && <p className="msg error">{err}</p>}</div>;

  return (
    <div className="hs-page">
      {err && <p className="msg error">{err}</p>}

      <h3 className="hs-h3">Booking requests</h3>
      <div className="hs-list">
        {reqs.length === 0 && <div className="d-empty"><ClipboardList size={22} /><p>No booking requests yet.</p></div>}
        {reqs.map((b) => (
          <article className="hs-bk" key={b.id}>
            <div className="hs-bk-top"><b>{b.service_name}</b><span className={`hs-st s-${b.status}`}>{STATUS_TEXT[b.status]}</span></div>
            {biz.length > 1 && <p><Building2 size={14} /> {bizName(b.business_id)}</p>}
            <p><CalendarDays size={14} /> {dayText(b.scheduled_date)} · {SLOT_TEXT[b.slot]}</p>
            <p><MapPin size={14} /> {b.address}</p>
            <p><Phone size={14} /> {b.customer_name} · <a href={`tel:${b.customer_phone.replace(/[^+\d]/g, '')}`}>{b.customer_phone}</a></p>
            {b.notes && <p className="hs-note">“{b.notes}”</p>}
            <div className="hs-bk-foot">
              <b>{money(b.price)}</b>
              <span className="hs-acts">
                {b.status === 'requested' && <><button className="solid" onClick={() => setStatus(b, 'accepted')}>Accept</button><button onClick={() => setStatus(b, 'declined')}>Decline</button></>}
                {b.status === 'accepted' && <><button className="solid" onClick={() => setStatus(b, 'completed')}>Mark done</button><button onClick={() => setStatus(b, 'cancelled')}>Cancel</button></>}
              </span>
            </div>
          </article>
        ))}
      </div>

      <div className="hs-sec"><h3 className="hs-h3">Services I offer</h3><button onClick={() => setOpen(!open)}>{open ? 'Close' : <><Plus size={15} /> Add</>}</button></div>
      {open && (
        <form className="hs-form" onSubmit={add}>
          {biz.length > 1 && <label className="d-field"><span>Business</span><select value={f.business_id} onChange={set('business_id')}>{biz.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
          <label className="d-field"><span>Category</span><select value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value, service_id: '' })} required><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="d-field"><span>Service</span><select value={f.service_id} onChange={set('service_id')} required disabled={!f.cat}><option value="">{f.cat && choices.length === 0 ? 'All added already' : 'Choose…'}</option>{choices.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <div className="hs-two">
            <label className="d-field"><span>Your price (₹)</span><input type="number" min="1" step="1" value={f.price} onChange={set('price')} required /></label>
            <label className="d-field"><span>Time taken (min)</span><input type="number" min="5" max="1440" value={f.duration_min} onChange={set('duration_min')} placeholder="optional" /></label>
          </div>
          <label className="d-field"><span>Details (optional)</span><textarea rows={2} maxLength={300} value={f.note} onChange={set('note')} placeholder="What is included, products used, areas you serve…" /></label>
          <button className="btn btn-primary" disabled={busy || !f.service_id}>{busy ? 'Saving…' : 'Add service'}</button>
        </form>
      )}
      <div className="hs-list">
        {mine.length === 0 && !open && <div className="d-empty"><Hammer size={22} /><p>You have not listed any service yet. Tap Add.</p></div>}
        {mine.map((o) => (
          <article className={`hs-offer ${o.active ? '' : 'off'}`} key={o.id}>
            <div className="hs-offer-top">
              <div className="hs-offer-main"><b>{o.service?.name}</b><small>{biz.length > 1 ? `${bizName(o.business_id)} · ` : ''}{dur(o.duration_min) || 'Duration varies'}{o.active ? '' : ' · Paused'}</small></div>
              <b className="hs-price">{money(o.price)}</b>
            </div>
            <div className="hs-acts left">
              <button onClick={() => editPrice(o)}>Edit price</button>
              <button onClick={() => patch(o, { active: !o.active })}>{o.active ? 'Pause' : 'Resume'}</button>
              <button className="icon" onClick={() => remove(o)} aria-label="Delete"><Trash2 size={15} /></button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- Main ---------- */
export default function HomeServicesView({ user, name, intent, onOpenBusiness, onToast }) {
  const [tab, setTab] = useState(intent && intent.tab ? intent.tab : 'book');
  const [cats, setCats] = useState([]);
  const [svcs, setSvcs] = useState([]);
  const [offers, setOffers] = useState([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [c, s, o] = await Promise.all([
      supabase.from('hs_categories').select('*').order('sort'),
      supabase.from('hs_services').select('*').order('sort'),
      supabase.from('hs_offers').select('*, business:businesses(id,name,logo_url,rating_avg,rating_count,verified,owner_id)').eq('active', true).limit(2000),
    ]);
    setLoading(false);
    const bad = [c, s, o].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setCats(c.data || []);
    setSvcs(s.data || []);
    setOffers((o.data || []).filter((x) => x.business));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="dk hs">
      <section className="dk-hero">
        <div>
          <h1>Home Services</h1>
          <p>Trusted help for your home, at your doorstep</p>
        </div>
        <svg viewBox="0 0 150 110" className="dk-art" aria-hidden="true">
          <path d="M20 58L78 12l58 46v44H20z" fill="#8b5cf6" /><path d="M10 62L78 8l68 54" fill="none" stroke="#c4b5fd" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="62" y="66" width="32" height="36" rx="5" fill="#3b1480" /><circle cx="108" cy="42" r="12" fill="#fbbf24" /><path d="M104 42l3 3 6-6" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M34 20l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#ddd0ff" />
        </svg>
      </section>

      <div className="hs-tabs" role="tablist">
        {[['book', 'Book'], ['bookings', 'My Bookings'], ['provide', 'Provide']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {err && <p className="msg error">{err}</p>}
      {loading && !err && <p className="d-sub">Loading…</p>}
      {!loading && !err && tab === 'book' && <Browse cats={cats} svcs={svcs} offers={offers} user={user} name={name} onOpenBusiness={onOpenBusiness} onToast={onToast} goBookings={() => setTab('bookings')} />}
      {!loading && !err && tab === 'bookings' && <MyBookings user={user} onToast={onToast} />}
      {!loading && !err && tab === 'provide' && <Provide user={user} cats={cats} svcs={svcs} onToast={onToast} onChanged={load} />}
    </div>
  );
}