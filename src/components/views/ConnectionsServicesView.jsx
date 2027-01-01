import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ArrowRight, ArrowLeft, X, Scissors, Sparkles, Hand, Star, Heart, Droplets, Home, Bug, Paintbrush, Wrench,
  CalendarDays, MapPin, Phone, UserRound, ClipboardList, Check, Pencil, ShieldCheck, Zap, Users, Briefcase, Clock, ChevronDown,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Avatar from '../Avatar';
import '../../hs3.css';
import { money } from '../../lib/util';
import { fail, SLOT_TEXT, SLOTS, STATUS_TEXT, today, dayText, dur } from '../../lib/cs';
import CsWork from './CsWork.jsx';
import CsClientProfile from './CsClientProfile.jsx';
import CsDirectory from './CsDirectory.jsx';
import { JobCard, Calendar, SlotPicker } from './CsJobCard.jsx';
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
      <div className="d-sheet cs-sheet cs-book" onClick={(e) => e.stopPropagation()}>
        <button className="cs-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <aside className="cs-book-l">
          <div className="cs-book-head"><span><Wrench size={22} /></span><div><h3>Book a Service</h3><p>Select your preferred date and time</p></div></div>
          <div className="cs-book-svc">
            <Pic url={svc.image_url || cat?.image_url} slug={cat?.slug} className="hero" />
            <small>Service</small>
            <b>{svc.name}</b>
            <p>{cat?.name}{svc.duration_min ? ` · ${dur(svc.duration_min)}` : ''}</p>
            {svc.description && <p className="d">{svc.description}</p>}
          </div>
          <ul className="cs-book-ticks"><li><ShieldCheck size={16} /> Approved professionals</li><li><Home size={16} /> Comes to your home</li><li><Star size={16} /> Rated by clients</li><li><Check size={16} /> Pay after the service</li></ul>
        </aside>
        <form className="cs-book-r" onSubmit={submit}>
          <h4><CalendarDays size={18} /> Select Date</h4>
          <Calendar value={f.date} onChange={(d) => setF({ ...f, date: d })} />
          <h4><Clock size={18} /> Select Time Slot</h4>
          <SlotPicker value={f.slot} onChange={(v) => setF({ ...f, slot: v })} />
          <h4><UserRound size={18} /> Your Details</h4>
          <div className="cs-book-fields">
            <label className="d-field"><span>Your name</span><input value={f.name} onChange={set('name')} required maxLength={80} /></label>
            <label className="d-field"><span>Phone number</span><input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} required /></label>
            <label className="d-field wide"><span>Address</span><textarea rows={2} value={f.address} onChange={set('address')} required minLength={5} maxLength={400} placeholder="House no., street, area" /></label>
            <label className="d-field"><span>City</span><input value={f.city} onChange={set('city')} required maxLength={60} /></label>
          </div>
          <h4><ClipboardList size={18} /> Add Notes <small>(Optional)</small></h4>
          <textarea className="cs-book-notes" rows={2} value={f.notes} onChange={set('notes')} maxLength={500} placeholder="Any special request…" />
          {err && <p className="msg error">{err}</p>}
          <button className="cs-book-go" disabled={busy || !bookable}>{busy ? 'Booking…' : bookable ? `Confirm Booking • ${money(svc.price)}` : 'Price coming soon'}</button>
        </form>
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
function ServicesTab({ user, cats, svcs, settings, isAdmin, name, onToast, goBookings, reload, preCat }) {
  const [q, setQ] = useState('');
  const [catId, setCatId] = useState(preCat || null);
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
  const [proPics, setProPics] = useState({});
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
    if (pros.length) {
      const dir = await supabase.rpc('cs_pro_directory');
      setProPics(Object.fromEntries((dir.data || []).map((x) => [x.id, x.avatar_url])));
    }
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
  const PILL = { requested: 'Requested', assigned: 'Assigned', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' };
  const TONE = { requested: 'pending', assigned: 'pending', in_progress: 'pending', completed: 'done', cancelled: 'cancel' };
  return (
    <div className="hs-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><ClipboardList size={22} /><p>No bookings yet. Pick a service from the Services tab.</p></div>}
      {(rows || []).map((b) => {
        const rt = ratings[b.pro_id];
        const hasPro = b.pro_name && b.status !== 'cancelled';
        return (
          <JobCard key={b.id}
            icon={hasPro ? null : <Search size={22} />}
            avatar={hasPro ? proPics[b.pro_id] : null}
            name={hasPro ? b.pro_name : b.status === 'cancelled' ? 'Booking cancelled' : 'Waiting for a professional'}
            tone={TONE[b.status]} status={b.status === 'completed' && !b.verified_at ? 'Please confirm' : PILL[b.status]}
            lines={<>
              {!hasPro && b.status !== 'cancelled' && <small>A professional will accept your request soon</small>}
              {hasPro && <small>{rt ? <><Stars value={rt.rating_avg} size={13} /> {rt.rating_avg} ({rt.rating_count} {rt.rating_count === 1 ? 'review' : 'reviews'})</> : 'Your professional'}</small>}
              <small><MapPin size={12} /> {b.city}</small>
            </>}
            service={b.service_name} price={money(b.price)}
            when={`${dayText(b.scheduled_date)} • ${SLOT_TEXT[b.slot]}`}
            phone={hasPro ? b.pro_phone : null}
            actions={<>
              {b.status === 'completed' && !b.verified_at && <button className="solid" onClick={() => confirmDone(b)}>Confirm service done</button>}
              {['requested', 'assigned'].includes(b.status) && <button className="outline" onClick={() => cancel(b)}>Cancel</button>}
            </>}
            details={<>
              <p><MapPin size={14} /> {b.address}, {b.city}</p>
              {b.notes && <p className="hs-note">“{b.notes}”</p>}
              {b.status === 'completed' && b.paid_method && <p><Check size={14} /> Paid by {b.paid_method === 'upi' ? 'UPI' : 'cash'}</p>}
              {b.status === 'completed' && b.verified_at && <p><Check size={14} /> You confirmed this service</p>}
              {b.status === 'completed' && b.pro_id && (mine[b.id]
                ? <p><Check size={14} /> You rated {b.pro_name} <Stars value={mine[b.id].rating} size={12} /></p>
                : <RateBox title={`Rate ${b.pro_name || 'your professional'}`} onSubmit={async (r, t) => { const { error } = await supabase.rpc('cs_review', { p_booking: b.id, p_rating: r, p_comment: t }); if (error) return fail(error); onToast('Thanks for your review'); load(); return ''; }} />)}
            </>}
          />
        );
      })}
    </div>
  );
}

/* ---------- Hero photo ---------- */
function HeroArt({ mode }) {
  return <img className="cs2-photo" src={mode === 'pro' ? '/hs3-professional.jpg' : '/hs3-client.jpg'} alt="" />;
}

/* ---------- Featured professionals (real approved pros) ---------- */
function Featured({ cats, onAll }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { supabase.rpc('cs_pro_directory').then(({ data }) => setRows(data || [])); }, []);
  if (!rows || rows.length === 0) return null;
  const catName = (id) => cats.find((c) => c.id === id)?.name;
  return (
    <section className="cs3-feat">
      <div className="cs-sec"><h2>Featured Professionals</h2><button onClick={onAll}>See All <ArrowRight size={15} /></button></div>
      <div className="cs3-feat-row">
        {rows.slice(0, 8).map((p) => (
          <button key={p.id} className="cs3-fp" onClick={onAll}>
            <Avatar url={p.avatar_url} name={p.full_name} />
            <b>{p.full_name}</b>
            <small>{catName((p.category_ids || [])[0]) || 'Professional'}</small>
            {p.rating_avg ? <em><Star size={11} /> {Number(p.rating_avg).toFixed(1)}</em> : <em className="new">New</em>}
            <span>View</span>
          </button>
        ))}
      </div>
    </section>
  );
}

const TRUST = [[ShieldCheck, 'Approved Professionals'], [Zap, 'Quick Booking'], [Star, 'Rated by Clients'], [Check, 'Pay After Service']];

/* ---------- Main ---------- */
export default function ConnectionsServicesView({ user, name, intent, isAdmin, onToast }) {
  const [preCat, setPreCat] = useState(null);
  const [tab, setTab] = useState(intent && intent.tab && intent.tab !== 'work' && !(isAdmin && intent.tab === 'bookings') ? intent.tab : 'services');
  const [mode, setModeState] = useState(() => (intent && intent.tab === 'work' ? 'pro' : intent && intent.tab ? 'client' : 'client'));
  const setMode = (m) => setModeState(m);
  const [menuOpen, setMenuOpen] = useState(false);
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
  const tabs = useMemo(() => [['services', 'Services'], ...(isAdmin ? [['manage', 'Manage']] : [['pros', 'Professionals'], ['bookings', 'My Bookings'], ['profile', 'My Profile']])], [isAdmin]);
  const showSwitch = !isAdmin || isPro;
  const jump = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <div className="cs cs2 hs">
      {showSwitch && (
        <div className={`cs3-toggle ${mode}`} role="tablist">
          <i aria-hidden="true" />
          <button role="tab" aria-selected={mode === 'client'} onClick={() => setMode('client')}><Users size={15} /> Client</button>
          <button role="tab" aria-selected={mode === 'pro'} onClick={() => setMode('pro')}><Briefcase size={15} /> Professional</button>
        </div>
      )}

      <section className={`cs2-hero ${mode}`}>
        <div className="cs2-copy">
          <h1>{mode === 'pro' ? 'Welcome Professional!' : 'Welcome Back!'}</h1>
          <p>{mode === 'pro' ? 'Showcase your expertise, connect with clients and grow your business.' : 'Discover amazing professionals, explore services and build valuable connections.'}</p>
          <button className="cs2-cta" onClick={() => (mode === 'client' ? (setPreCat(null), setTab('pros'), jump('cs-main')) : jump('cs-work'))}>{mode === 'pro' ? (isPro ? 'View My Work' : 'Create Profile') : 'Find Professionals'} <ArrowRight size={14} /></button>
        </div>
        <HeroArt mode={mode} />
      </section>

      <div id="cs-main" />
      {mode === 'client' && (
        <div className="cs3-menu">
          <button className={menuOpen ? 'open' : ''} onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>
            <span>{(tabs.find(([id]) => id === tab) || tabs[0])[1]}</span><ChevronDown size={16} />
          </button>
          {menuOpen && (
            <ul role="menu">
              {tabs.map(([id, label]) => <li key={id}><button role="menuitem" className={tab === id ? 'on' : ''} onClick={() => { setPreCat(null); setTab(id); setMenuOpen(false); }}>{label}{tab === id && <Check size={14} />}</button></li>)}
            </ul>
          )}
        </div>
      )}
      {mode === 'client' && tab === 'services' && !isAdmin && !loading && !err && <Featured cats={cats} onAll={() => setTab('pros')} />}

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
      {!loading && !err && mode === 'client' && tab === 'services' && <ServicesTab preCat={preCat} user={user} reload={load} cats={cats} svcs={svcs} settings={settings} isAdmin={isAdmin} name={name} onToast={onToast} goBookings={() => setTab('bookings')} />}
      {!loading && !err && mode === 'client' && tab === 'pros' && !isAdmin && <CsDirectory cats={cats} onBook={(c) => { setPreCat(c || null); setTab('services'); }} />}
      {!loading && !err && mode === 'client' && tab === 'bookings' && <MyBookings user={user} onToast={onToast} />}
      {!loading && !err && mode === 'client' && tab === 'profile' && !isAdmin && <CsClientProfile user={user} name={name} onToast={onToast} />}
      {!loading && !err && mode === 'pro' && <div id="cs-work"><CsWork user={user} name={name} pro={pro} cats={cats} onChanged={load} onToast={onToast} /></div>}
      {!loading && !err && mode === 'client' && tab === 'manage' && isAdmin && <CsManage user={user} cats={cats} svcs={svcs} settings={settings} reload={load} onToast={onToast} />}
    </div>
  );
}