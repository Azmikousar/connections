import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ArrowRight, ArrowLeft, X, Scissors, Sparkles, Hand, Star, Heart, Droplets, Home, Bug, Paintbrush, Wrench,
  CalendarDays, MapPin, Phone, UserRound, ClipboardList, Check, Pencil, ShieldCheck, Zap, Users, Briefcase,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { money } from '../../lib/util';
import { fail, SLOT_TEXT, SLOTS, STATUS_TEXT, today, dayText, dur } from '../../lib/cs';
import CsWork from './CsWork.jsx';
import CsClientProfile from './CsClientProfile.jsx';
import { Stars, RateBox } from './CsReviews';
import CsManage, { SvcRow, ImgBtn } from './CsManage.jsx';

const ICONS = { hair: Scissors, makeup: Sparkles, mehndi: Hand, 'nail-art': Star, facial: Heart, spa: Droplets, 'home-help': Home, 'cleaning-pest': Bug, 'deep-clean': Sparkles, painting: Paintbrush, repairs: Wrench };

/* image or a soft gradient with the category icon */
export function Pic({ url, slug, className = '' }) {
  const Ic = ICONS[slug] || Sparkles;
  return (
    <span className={`cs-pic ${className}`}>
      {url ? <img src={url} alt="" loading="lazy" /> : <Ic size={28} />}
    </span>
  );
}

/* ---------- Service details + booking ---------- */
function ServiceSheet({ svc, cat, name, onClose, onBooked }) {
  const [step, setStep] = useState('info');
  const [f, setF] = useState({ name: name || '', phone: '', address: '', city: '', date: today(), slot: 'morning', notes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const bookable = svc.price != null;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const { error } = await supabase.rpc('cs_book', { p_service: svc.id, p_name: f.name, p_phone: f.phone, p_address: f.address, p_city: f.city, p_date: f.date, p_slot: f.slot, p_notes: f.notes });
    setBusy(false);
    if (error) setErr(fail(error)); else onBooked();
  };
  return (
    <div className="d-overlay center" onClick={onClose}>
      <div className="d-sheet cs-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="cs-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        {step === 'info' ? (
          <>
            <Pic url={svc.image_url || cat?.image_url} slug={cat?.slug} className="hero" />
            <h3 className="cs-title">{svc.name}</h3>
            <p className="cs-meta">{cat?.name}{svc.duration_min ? ` · ${dur(svc.duration_min)}` : ''}</p>
            {svc.description && <p className="cs-desc">{svc.description}</p>}
            <ul className="cs-ticks"><li><Check size={14} /> Professional comes to your home</li><li><Check size={14} /> Pay after the service (cash or UPI)</li></ul>
            <div className="cs-buy"><b>{bookable ? money(svc.price) : 'Price coming soon'}</b><button className="cs-cta" disabled={!bookable} onClick={() => setStep('form')}>Book now <ArrowRight size={15} /></button></div>
          </>
        ) : (
          <form className="form" onSubmit={submit}>
            <button type="button" className="hs-back" onClick={() => setStep('info')}><ArrowLeft size={16} /> {svc.name} · {money(svc.price)}</button>
            <label className="d-field"><span>Your name</span><input value={f.name} onChange={set('name')} required maxLength={80} /></label>
            <label className="d-field"><span>Phone number</span><input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} required /></label>
            <label className="d-field"><span>Address</span><textarea rows={2} value={f.address} onChange={set('address')} required minLength={5} maxLength={400} placeholder="House no., street, area" /></label>
            <label className="d-field"><span>City</span><input value={f.city} onChange={set('city')} required maxLength={60} /></label>
            <div className="hs-two">
              <label className="d-field"><span>Date</span><input type="date" min={today()} value={f.date} onChange={set('date')} required /></label>
              <label className="d-field"><span>Time slot</span><select value={f.slot} onChange={set('slot')}>{SLOTS.map(([id, l, t]) => <option key={id} value={id}>{l} · {t}</option>)}</select></label>
            </div>
            <label className="d-field"><span>Notes (optional)</span><textarea rows={2} value={f.notes} onChange={set('notes')} maxLength={500} /></label>
            {err && <p className="msg error">{err}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Booking…' : `Confirm booking · ${money(svc.price)}`}</button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------- Admin: edit a service or category image right here ---------- */
function AdminEdit({ svc, cat, userId, reload, onClose, onToast }) {
  const [err, setErr] = useState('');
  const [img, setImg] = useState(cat ? cat.image_url : null);
  const saveCat = async (patch) => {
    const { error } = await supabase.from('cs_categories').update(patch).eq('id', cat.id);
    if (error) setErr(fail(error)); else { onToast('Saved'); reload(); }
  };
  return (
    <div className="d-overlay center" onClick={onClose}>
      <div className="d-sheet cs-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="cs-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <h3 className="cs-title">{svc ? `Edit ${svc.name}` : `Edit ${cat.name}`}</h3>
        {err && <p className="msg error">{err}</p>}
        {svc ? (
          <SvcRow s={svc} userId={userId} reload={reload} onError={setErr} onToast={onToast} onSaved={onClose} />
        ) : (
          <div className="cs-svcrow">
            <ImgBtn userId={userId} kind="cs" url={img} onUrl={(u) => { setImg(u); saveCat({ image_url: u }); }} onError={setErr} />
            <label className="check"><input type="checkbox" checked={cat.active} onChange={(e) => saveCat({ active: e.target.checked })} /> <span>Visible to customers</span></label>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Services tab ---------- */
function ServicesTab({ user, cats, svcs, settings, isAdmin, name, onToast, goBookings, reload }) {
  const [q, setQ] = useState('');
  const [catId, setCatId] = useState(null);
  const [allPop, setAllPop] = useState(false);
  const [open, setOpen] = useState(null);
  const [edit, setEdit] = useState(null);
  const catsRef = useRef(null);
  const catOf = (id) => cats.find((c) => c.id === id);
  const live = isAdmin ? svcs : svcs.filter((s) => s.active);
  const popular = live.filter((s) => s.popular);
  const term = q.trim().toLowerCase();
  const shown = term ? live.filter((s) => s.name.toLowerCase().includes(term) || catOf(s.category_id)?.name.toLowerCase().includes(term)) : catId ? live.filter((s) => s.category_id === catId) : null;
  const banner = settings.banner_image;
  const collage = cats.filter((c) => c.active && c.image_url).slice(0, 3).map((c) => c.image_url);

  const Card = ({ s }) => (
    <div className={`cs-cardwrap ${s.active ? '' : 'dim'}`}>
      <button className="cs-card" onClick={() => setOpen(s)}>
        <Pic url={s.image_url || catOf(s.category_id)?.image_url} slug={catOf(s.category_id)?.slug} />
        <b>{s.name}</b>
        <small>{s.price != null ? <>{money(s.price)}{s.duration_min ? ` · ${dur(s.duration_min)}` : ''}</> : 'Price coming soon'}{s.active ? '' : ' · Hidden'}</small>
      </button>
      {isAdmin && <button className="cs-edit" onClick={() => setEdit({ svc: s })} aria-label={`Edit ${s.name}`}><Pencil size={14} /></button>}
    </div>
  );

  return (
    <div className="hs-page">
      <label className="hs-search"><Search size={19} /><input placeholder="Search for a service" value={q} onChange={(e) => setQ(e.target.value)} /></label>

      {!term && (
        <section className={`cs-banner ${banner ? 'has-img' : ''}`} style={banner ? { backgroundImage: `linear-gradient(90deg, rgba(20,8,48,0.9) 35%, rgba(20,8,48,0.1)), url(${banner})` } : undefined}>
          {!banner && collage.length > 0 && <div className="cs-collage">{collage.map((u, i) => <img key={i} src={u} alt="" />)}</div>}
          <h2>{settings.banner_title || 'Beauty & home services at your doorstep'}</h2>
          <p>{settings.banner_sub || 'Book a professional from Connections'}</p>
          <ul><li><Check size={14} /> Book in minutes</li><li><Check size={14} /> At your home</li><li><Check size={14} /> Pay after the service</li></ul>
          <button onClick={() => catsRef.current && catsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Book Now <ArrowRight size={16} /></button>
        </section>
      )}

      {!term && (
        <div className="cs-cats" ref={catsRef}>
          {cats.filter((c) => isAdmin || c.active).map((c) => (
            <div className={`cs-catwrap ${c.active ? '' : 'dim'}`} key={c.id}>
              <button className={catId === c.id ? 'on' : ''} onClick={() => setCatId(catId === c.id ? null : c.id)}>
                <Pic url={c.image_url} slug={c.slug} /><span>{c.name}</span>
              </button>
              {isAdmin && <button className="cs-edit" onClick={() => setEdit({ cat: c })} aria-label={`Edit ${c.name}`}><Pencil size={13} /></button>}
            </div>
          ))}
        </div>
      )}

      {shown ? (
        <>
          {catId && !term && <h2 className="hs-h2">{catOf(catId)?.name}</h2>}
          <div className="cs-grid">{shown.map((s) => <Card key={s.id} s={s} />)}</div>
          {shown.length === 0 && <div className="d-empty"><Search size={22} /><p>No services here yet.</p></div>}
        </>
      ) : (
        <>
          {popular.length > 0 && (
            <>
              <div className="cs-sec"><h2>Popular Services</h2><button onClick={() => setAllPop(!allPop)}>{allPop ? 'Show less' : 'View All'} <ArrowRight size={15} /></button></div>
              <div className={allPop ? 'cs-grid' : 'cs-row'}>{popular.map((s) => <Card key={s.id} s={s} />)}</div>
            </>
          )}
          {popular.length === 0 && isAdmin && <p className="d-note">Admin: tap the pencil on any service to set its price, image and description, or mark it Popular.</p>}
          {live.every((s) => s.price == null) && !isAdmin && <p className="d-note">Prices are being added. Services become bookable as soon as they have a price.</p>}
        </>
      )}

      {!term && !catId && <div className="cs2-trust">{TRUST.map(([Ic, t]) => <div key={t}><Ic size={20} /><b>{t}</b></div>)}</div>}

      {edit && <AdminEdit svc={edit.svc} cat={edit.cat} userId={user.id} reload={reload} onClose={() => setEdit(null)} onToast={onToast} />}
      {open && <ServiceSheet svc={open} cat={catOf(open.category_id)} name={name} onClose={() => setOpen(null)} onBooked={() => { setOpen(null); onToast('Booking requested'); goBookings(); }} />}
    </div>
  );
}

/* ---------- My bookings ---------- */
function MyBookings({ user, onToast }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [ratings, setRatings] = useState({});
  const [mine, setMine] = useState({});
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('cs_bookings').select('*').eq('customer_id', user.id).order('created_at', { ascending: false }).limit(100);
    if (error) return setErr(fail(error));
    setErr(''); setRows(data || []);
    const pros = [...new Set((data || []).map((b) => b.pro_id).filter(Boolean))];
    const [pr, rv] = await Promise.all([
      pros.length ? supabase.rpc('cs_pro_ratings', { p_pros: pros }) : Promise.resolve({ data: [] }),
      supabase.from('cs_reviews').select('booking_id, rating').eq('reviewer_id', user.id).eq('kind', 'client_to_pro'),
    ]);
    setRatings(Object.fromEntries((pr.data || []).map((x) => [x.pro_id, x])));
    setMine(Object.fromEntries((rv.data || []).map((x) => [x.booking_id, x])));
  }, [user.id]);
  useEffect(() => { load(); }, [load]);
  const cancel = async (b) => {
    if (!window.confirm('Cancel this booking?')) return;
    const { error } = await supabase.rpc('cs_cancel', { p_id: b.id });
    if (error) setErr(fail(error)); else { onToast('Booking cancelled'); load(); }
  };
  const confirmDone = async (b) => {
    const { error } = await supabase.rpc('cs_verify', { p_id: b.id });
    if (error) setErr(fail(error)); else { onToast('Thanks for confirming'); load(); }
  };
  return (
    <div className="hs-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><ClipboardList size={22} /><p>No bookings yet. Pick a service from the Services tab.</p></div>}
      {(rows || []).map((b) => (
        <article className="hs-bk" key={b.id}>
          <div className="hs-bk-top"><b>{b.service_name}</b><span className={`hs-st s-${['assigned', 'in_progress'].includes(b.status) ? 'accepted' : b.status === 'requested' ? '' : b.status}`}>{STATUS_TEXT[b.status]}</span></div>
          <p><CalendarDays size={14} /> {dayText(b.scheduled_date)} · {SLOT_TEXT[b.slot]}</p>
          <p><MapPin size={14} /> {b.address}, {b.city}</p>
          {b.pro_name && b.status !== 'cancelled' && <p><UserRound size={14} /> {b.pro_name}{ratings[b.pro_id] ? <> · <Stars value={ratings[b.pro_id].rating_avg} size={12} /> {ratings[b.pro_id].rating_avg} ({ratings[b.pro_id].rating_count})</> : null}{b.pro_phone ? <> · <a href={`tel:${b.pro_phone.replace(/[^+\d]/g, '')}`}><Phone size={12} /> {b.pro_phone}</a></> : null}</p>}
          {b.status === 'completed' && b.paid_method && <p><Check size={14} /> Paid by {b.paid_method === 'upi' ? 'UPI' : 'cash'}</p>}
          {b.status === 'completed' && !b.verified_at && <p className="d-note">Was the service done? Please confirm.</p>}
          {b.status === 'completed' && b.verified_at && <p><Check size={14} /> You confirmed this service</p>}
          {b.status === 'completed' && b.pro_id && (mine[b.id]
            ? <p><Check size={14} /> You rated {b.pro_name} <Stars value={mine[b.id].rating} size={12} /></p>
            : <RateBox title={`Rate ${b.pro_name || 'your professional'}`} onSubmit={async (r, t) => { const { error } = await supabase.rpc('cs_review', { p_booking: b.id, p_rating: r, p_comment: t }); if (error) return fail(error); onToast('Thanks for your review'); load(); return ''; }} />)}
          <div className="hs-bk-foot"><b>{money(b.price)}</b>
            {['requested', 'assigned'].includes(b.status) && <button onClick={() => cancel(b)}>Cancel</button>}
            {b.status === 'completed' && !b.verified_at && <span className="hs-acts"><button className="solid" onClick={() => confirmDone(b)}>Confirm service done</button></span>}
          </div>
        </article>
      ))}
    </div>
  );
}

/* ---------- Hero art (pure SVG, no images) ---------- */
function HeroArt({ mode }) {
  return mode === 'pro' ? (
    <svg className="cs2-art" viewBox="0 0 170 190" aria-hidden="true">
      <circle cx="40" cy="50" r="22" fill="#d9c8ff" /><path d="M31 58l18-18m-4-6a9 9 0 0 1 11 11l-4 3-8-8z" stroke="#7c3aed" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M20 190c2-46 30-62 66-62s64 16 66 62z" fill="#6d28d9" /><path d="M72 128l14 22 14-22z" fill="#5b21b6" />
      <rect x="72" y="104" width="28" height="30" rx="10" fill="#e8b48c" /><ellipse cx="86" cy="84" rx="30" ry="34" fill="#f1c29d" />
      <path d="M54 80c0-30 14-44 32-44s32 14 32 44c-8-12-20-16-32-16s-24 4-32 16z" fill="#4c1d95" /><path d="M52 78h70c6 0 10 3 10 6H48c0-3 2-6 4-6z" fill="#5b21b6" />
      <path d="M68 92c0 0 4 2 6 0m24 0c2 2 6 0 6 0" stroke="#2b1650" strokeWidth="3" strokeLinecap="round" fill="none" /><path d="M74 106c8 8 22 8 28 0" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  ) : (
    <svg className="cs2-art" viewBox="0 0 170 190" aria-hidden="true">
      <path d="M118 28l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#c4b5fd" /><path d="M30 60l-12-6m14-8l-8-12m22 6l-2-12" stroke="#7c3aed" strokeWidth="5" strokeLinecap="round" />
      <path d="M10 190c4-44 34-60 76-60s70 16 74 60z" fill="#7c3aed" />
      <rect x="72" y="104" width="28" height="30" rx="10" fill="#e8b48c" />
      <path d="M52 84c-8 40 6 64 34 64s42-24 34-64c-4-30-20-40-34-40s-30 10-34 40z" fill="#2b1650" />
      <ellipse cx="86" cy="92" rx="26" ry="32" fill="#f4cfae" />
      <path d="M58 82c4-30 18-38 30-38 16 0 28 12 28 36-8-12-20-18-30-18s-20 6-28 20z" fill="#2b1650" />
      <path d="M72 92c0 0 4-3 8 0m14 0c4-3 8 0 8 0" stroke="#2b1650" strokeWidth="3" strokeLinecap="round" fill="none" /><path d="M76 110c6 8 18 8 24 0" stroke="#b4533a" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

const TRUST = [[ShieldCheck, 'Approved Professionals'], [Zap, 'Quick Booking'], [Star, 'Rated by Clients'], [Check, 'Pay After Service']];

/* ---------- Main ---------- */
export default function ConnectionsServicesView({ user, name, intent, isAdmin, onToast }) {
  const [tab, setTab] = useState(intent && intent.tab && intent.tab !== 'work' && !(isAdmin && intent.tab === 'bookings') ? intent.tab : 'services');
  const [mode, setModeState] = useState(() => (intent && intent.tab === 'work' ? 'pro' : intent && intent.tab ? 'client' : 'client'));
  const setMode = (m) => setModeState(m);
  const [cats, setCats] = useState([]);
  const [svcs, setSvcs] = useState([]);
  const [settings, setSettings] = useState({});
  const [pro, setPro] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [c, s, st, p] = await Promise.all([
      supabase.from('cs_categories').select('*').order('sort'),
      supabase.from('cs_services').select('*').order('sort'),
      supabase.from('cs_settings').select('*'),
      supabase.from('cs_pros').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    setLoading(false);
    const bad = [c, s, st, p].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setCats(c.data || []);
    setSvcs(s.data || []);
    setSettings(Object.fromEntries((st.data || []).map((r) => [r.key, r.value])));
    setPro(p.data || null);
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  const isPro = !!(pro && pro.status === 'approved');
  const tabs = useMemo(() => [['services', 'Services'], ...(isAdmin ? [['manage', 'Manage']] : [['bookings', 'My Bookings'], ['profile', 'My Profile']])], [isAdmin]);
  const showSwitch = !isAdmin || isPro;
  const jump = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <div className="cs cs2 hs">
      <section className={`cs2-hero ${mode}`}>
        <div className="cs2-copy">
          <span className="cs2-tag">{mode === 'pro' ? 'For Professionals' : 'For Clients'}</span>
          <h1>{mode === 'pro' ? <>Showcase Your<br />Skills &amp; <em>Get Hired</em></> : <>Find the Right<br /><em>Professional</em></>}</h1>
          <p>{mode === 'pro' ? 'Join our team, accept jobs and grow your business.' : 'Book trusted professionals for your home, at your doorstep.'}</p>
          <button className="cs2-cta" onClick={() => jump('cs-main')}>{mode === 'pro' ? (isPro ? 'View My Work' : 'Join as Professional') : 'Book a Service'} <ArrowRight size={15} /></button>
        </div>
        <HeroArt mode={mode} />
      </section>

      {showSwitch ? (
        <div className="cs2-switch" role="tablist">
          <button role="tab" aria-selected={mode === 'client'} className={mode === 'client' ? 'on' : ''} onClick={() => setMode('client')}><Users size={16} /> Clients</button>
          <button role="tab" aria-selected={mode === 'pro'} className={mode === 'pro' ? 'on' : ''} onClick={() => setMode('pro')}><Briefcase size={16} /> Professionals</button>
        </div>
      ) : <div className="cs2-gap" />}

      <div id="cs-main" />
      {mode === 'client' && (
        <div className="cs-tabs" role="tablist">
          {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
        </div>
      )}

      {mode === 'pro' && !isPro && (
        <section className="cs2-why">
          <div>
            <h2>Why Join Connections?</h2>
            <ul>{['Get client requests near you', 'Showcase your skills and services', 'Manage your bookings easily', 'Grow your business and earnings'].map((t) => <li key={t}><Check size={16} /> {t}</li>)}</ul>
          </div>
          <div className="cs2-bars" aria-hidden="true"><i style={{ height: '28%' }} /><i style={{ height: '48%' }} /><i style={{ height: '68%' }} /><i style={{ height: '92%' }} /></div>
        </section>
      )}
      {mode === 'pro' && !pro && (
        <section className="cs2-earn">
          <Zap size={26} />
          <div><b>Start Earning Today</b><small>Apply below. Our team reviews every application.</small></div>
          <button onClick={() => jump('cs-work')}>Get Started <ArrowRight size={14} /></button>
        </section>
      )}

      {err && <p className="msg error">{err}</p>}
      {loading && !err && <p className="d-sub">Loading…</p>}
      {!loading && !err && mode === 'client' && tab === 'services' && <ServicesTab user={user} reload={load} cats={cats} svcs={svcs} settings={settings} isAdmin={isAdmin} name={name} onToast={onToast} goBookings={() => setTab('bookings')} />}
      {!loading && !err && mode === 'client' && tab === 'bookings' && <MyBookings user={user} onToast={onToast} />}
      {!loading && !err && mode === 'client' && tab === 'profile' && !isAdmin && <CsClientProfile user={user} name={name} onToast={onToast} />}
      {!loading && !err && mode === 'pro' && <div id="cs-work"><CsWork user={user} name={name} pro={pro} cats={cats} onChanged={load} onToast={onToast} /></div>}
      {!loading && !err && mode === 'client' && tab === 'manage' && isAdmin && <CsManage user={user} cats={cats} svcs={svcs} settings={settings} reload={load} onToast={onToast} />}
    </div>
  );
}