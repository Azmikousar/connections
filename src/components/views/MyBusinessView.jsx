import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, MapPin, ArrowLeft, Wrench, X, Briefcase, BadgeCheck, MoreHorizontal, Eye, Search, Settings, Package, ShoppingBag, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCategories, priceText, dbError } from '../../lib/db';
import { uploadImage } from '../../lib/upload';
import { openConversation, chatError } from '../../lib/chat';
import ImagePick from '../ImagePick.jsx';
import ProductsManager from './ProductsManager.jsx';
import OrdersManager from './OrdersManager.jsx';

const STATUS = {
  active: 'Open',
  temporarily_closed: 'Temporarily closed',
  permanently_closed: 'Permanently closed',
};

/* ---------- Business form ---------- */
function BusinessForm({ initial, userId, cats, onDone, onCancel }) {
  const [f, setF] = useState({
    name: initial?.name || '',
    category_id: initial?.category_id || '',
    about: initial?.about || '',
    city: initial?.city || '',
    phone: initial?.phone || '',
    email: initial?.email || '',
    website: initial?.website || '',
    status: initial?.status || 'active',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const row = { ...f, name: f.name.trim(), category_id: f.category_id || null };
    try {
      if (logoFile) row.logo_url = await uploadImage(userId, 'business', logoFile, 512);
      if (coverFile) row.cover_url = await uploadImage(userId, 'business', coverFile, 1600);
    } catch (upErr) {
      setBusy(false);
      return setErr(upErr.message || 'Image upload failed.');
    }
    const { error } = initial
      ? await supabase.from('businesses').update(row).eq('id', initial.id)
      : await supabase.from('businesses').insert({ ...row, owner_id: userId });
    setBusy(false);
    if (error) setErr(dbError(error));
    else onDone();
  };

  return (
    <form className="d-pform" onSubmit={submit}>
      <div className="d-form-head">
        <h3>{initial ? 'Edit business' : 'Create business'}</h3>
        <button type="button" className="d-icon" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      <ImagePick label="Cover photo" wide current={initial?.cover_url} file={coverFile} onPick={setCoverFile} />
      <ImagePick label="Logo" current={initial?.logo_url} file={logoFile} onPick={setLogoFile} />
      <label className="d-field"><span>Business name *</span>
        <input value={f.name} onChange={set('name')} required minLength={2} maxLength={120} placeholder="e.g. Aisha's Home Bakery" /></label>
      <label className="d-field"><span>Category</span>
        <select value={f.category_id} onChange={set('category_id')}>
          <option value="">Select a category</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
      <label className="d-field"><span>About</span>
        <textarea rows={3} value={f.about} onChange={set('about')} maxLength={2000} placeholder="What do you offer?" /></label>
      <label className="d-field"><span>City</span>
        <input value={f.city} onChange={set('city')} placeholder="e.g. Hyderabad" /></label>
      <div className="d-two">
        <label className="d-field"><span>Phone</span>
          <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+91…" /></label>
        <label className="d-field"><span>Email</span>
          <input type="email" value={f.email} onChange={set('email')} /></label>
      </div>
      <label className="d-field"><span>Website</span>
        <input type="url" value={f.website} onChange={set('website')} placeholder="https://" /></label>
      <label className="d-field"><span>Status</span>
        <select value={f.status} onChange={set('status')}>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></label>
      {err && <p className="msg error">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create business'}</button>
    </form>
  );
}

/* ---------- Services of one business ---------- */
function ServicesManager({ business, cats, onBack }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const blank = { title: '', description: '', category_id: business.category_id || '', pricing_type: 'fixed', price: '', mode: 'offline' };
  const [f, setF] = useState(blank);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('services')
      .select('*, category:categories(name)')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) setErr(dbError(error));
    else setServices(data || []);
  }, [business.id]);

  useEffect(() => { load(); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const row = {
      business_id: business.id,
      title: f.title.trim(),
      description: f.description.trim() || null,
      category_id: f.category_id || null,
      pricing_type: f.pricing_type,
      price: f.pricing_type === 'quote' || f.price === '' ? null : Number(f.price),
      mode: f.mode,
    };
    const { error } = await supabase.from('services').insert(row);
    setBusy(false);
    if (error) return setErr(dbError(error));
    setF(blank);
    setAdding(false);
    load();
  };

  const toggle = async (s) => {
    await supabase.from('services').update({ active: !s.active }).eq('id', s.id);
    load();
  };

  const remove = async (s) => {
    if (!window.confirm(`Delete service "${s.title}"?`)) return;
    await supabase.from('services').delete().eq('id', s.id);
    load();
  };

  return (
    <div>
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> My businesses</button>
      <h2 className="d-title">{business.name}</h2>
      <p className="d-sub">Services you offer under this business.</p>

      {err && <p className="msg error">{err}</p>}

      {!adding && (
        <button className="btn btn-primary d-cta left" onClick={() => setAdding(true)}><Plus size={18} /> Add service</button>
      )}

      {adding && (
        <form className="d-pform" onSubmit={add}>
          <div className="d-form-head">
            <h3>New service</h3>
            <button type="button" className="d-icon" onClick={() => setAdding(false)} aria-label="Close"><X size={18} /></button>
          </div>
          <label className="d-field"><span>Service title *</span>
            <input value={f.title} onChange={set('title')} required minLength={2} maxLength={120} placeholder="e.g. Birthday cake (1 kg)" /></label>
          <label className="d-field"><span>Description</span>
            <textarea rows={3} value={f.description} onChange={set('description')} maxLength={2000} /></label>
          <label className="d-field"><span>Category</span>
            <select value={f.category_id} onChange={set('category_id')}>
              <option value="">Select a category</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <div className="d-two">
            <label className="d-field"><span>Pricing</span>
              <select value={f.pricing_type} onChange={set('pricing_type')}>
                <option value="fixed">Fixed price</option>
                <option value="hourly">Per hour</option>
                <option value="quote">Quote on request</option>
              </select></label>
            {f.pricing_type !== 'quote' && (
              <label className="d-field"><span>Price (₹)</span>
                <input type="number" min="0" step="1" value={f.price} onChange={set('price')} placeholder="0" /></label>
            )}
          </div>
          <label className="d-field"><span>Delivery</span>
            <select value={f.mode} onChange={set('mode')}>
              <option value="offline">In person</option>
              <option value="online">Online</option>
              <option value="both">Online and in person</option>
            </select></label>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Add service'}</button>
        </form>
      )}

      <div className="d-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && services.length === 0 && !adding && (
          <div className="d-empty"><Wrench size={22} /><p>No services yet. Add your first one.</p></div>
        )}
        {services.map((s) => (
          <div className={`d-card ${s.active ? '' : 'off'}`} key={s.id}>
            <div className="d-card-main">
              <b>{s.title}</b>
              <small>{s.category?.name || 'Uncategorised'} · {priceText(s)} · {s.mode === 'both' ? 'Online & in person' : s.mode === 'online' ? 'Online' : 'In person'}</small>
              {s.description && <p>{s.description}</p>}
            </div>
            <div className="d-card-actions">
              <button className="d-chip" onClick={() => toggle(s)}>{s.active ? 'Visible' : 'Hidden'}</button>
              <button className="d-icon" onClick={() => remove(s)} aria-label="Delete service"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Enquiries inbox for one business ---------- */
function EnquiriesManager({ business, onBack, onChat }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('enquiries')
      .select('*, service:services(title)')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) setErr(/does not exist|schema cache|relation/i.test(error.message)
      ? 'Enquiries are not set up yet. Run supabase/phase1b_enquiries.sql in the Supabase SQL Editor.'
      : dbError(error));
    else { setErr(''); setRows(data || []); }
  }, [business.id]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    await supabase.from('enquiries').update({ status }).eq('id', id);
    load();
  };

  const reply = async (r) => {
    try {
      const cid = await openConversation({ businessId: business.id, ownerId: business.owner_id, customerId: r.sender_id, customerName: r.sender_name });
      onChat(cid);
    } catch (e) {
      setErr(chatError(e));
    }
  };

  const contactHref = (c) => (!c ? null : c.includes('@') ? `mailto:${c}` : /^[+\d][\d\s()+-]{6,}$/.test(c) ? `tel:${c.replace(/[^+\d]/g, '')}` : null);

  return (
    <div>
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> My businesses</button>
      <h2 className="d-title">Enquiries</h2>
      <p className="d-sub">Messages and quote requests sent to {business.name}.</p>
      {err && <p className="msg error">{err}</p>}
      <div className="d-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && (
          <div className="d-empty"><Wrench size={22} /><p>No enquiries yet. Share your business page to get them.</p></div>
        )}
        {rows.map((r) => {
          const href = contactHref(r.sender_contact);
          return (
            <div className="d-card" key={r.id}>
              <div className="d-card-main">
                <b>{r.sender_name || 'Someone'} <span className={`d-status ${r.status}`}>{r.status}</span></b>
                <small>
                  {new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  {r.service?.title && <> · {r.service.title}</>}
                </small>
                <p>{r.message}</p>
                {r.sender_contact && (href ? <a className="d-link" href={href}>{r.sender_contact}</a> : <small>{r.sender_contact}</small>)}
              </div>
              <div className="d-card-actions">
                <button className="btn btn-outline d-small" onClick={() => reply(r)}>Reply in chat</button>
                <select className="d-select" value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} aria-label="Status">
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Main screen ---------- */
export default function MyBusinessView({ user, intent, onOpen, onChat, go }) {
  const cats = useCategories();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [form, setForm] = useState(intent?.create ? 'new' : null); // null | 'new' | business
  const [managing, setManaging] = useState(null);
  const [inbox, setInbox] = useState(null);
  const [prodBiz, setProdBiz] = useState(null);
  const [ordBiz, setOrdBiz] = useState(null);
  const [menuId, setMenuId] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('businesses')
      .select('*, category:categories(name)')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) setErr(dbError(error));
    else { setErr(''); setList(data || []); }
  }, [user.id]);

  useEffect(() => { load(); }, [load]);

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.name}" and all its services? This cannot be undone.`)) return;
    const { error } = await supabase.from('businesses').delete().eq('id', b.id);
    if (error) setErr(dbError(error));
    else load();
  };

  if (prodBiz) return <ProductsManager business={prodBiz} cats={cats} userId={user.id} onBack={() => setProdBiz(null)} />;
  if (ordBiz) return <OrdersManager business={ordBiz} onBack={() => setOrdBiz(null)} onChat={onChat} />;
  if (inbox) return <EnquiriesManager business={inbox} onBack={() => setInbox(null)} onChat={onChat} />;
  if (managing) return <ServicesManager business={managing} cats={cats} onBack={() => setManaging(null)} />;

  if (form)
    return (
      <BusinessForm
        initial={form === 'new' ? null : form}
        userId={user.id}
        cats={cats}
        onCancel={() => setForm(null)}
        onDone={() => { setForm(null); load(); }}
      />
    );

  return (
    <div className="mb-list">
      <section className="mb-hero">
        <div>
          <h1>My Business</h1>
          <p>Create business profiles and list the services each one offers.</p>
        </div>
        <svg viewBox="0 0 150 120" className="mb-store" aria-hidden="true">
          <ellipse cx="75" cy="104" rx="62" ry="10" fill="rgba(255,255,255,0.25)" />
          <rect x="30" y="52" width="90" height="52" rx="6" fill="#e9dcff" />
          <rect x="40" y="66" width="22" height="38" rx="3" fill="#a78bfa" />
          <rect x="72" y="64" width="38" height="24" rx="3" fill="#c4b5fd" />
          <path d="M24 30h102l8 24H16z" fill="#fff" />
          {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${24 + i * 20.4} 30h20.4l-1 24h-20.4z`} fill={i % 2 ? '#fff' : '#a78bfa'} />)}
          <path d="M20 54q10 10 20 0q10 10 20 0q10 10 20 0q10 10 20 0q10 10 20 0" fill="none" stroke="#7c3aed" strokeWidth="3" />
          <ellipse cx="75" cy="70" rx="72" ry="14" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" transform="rotate(-12 75 70)" />
        </svg>
      </section>

      <button className="mb-create" onClick={() => setForm('new')}><Plus size={20} /> Create Business</button>

      {err && <p className="msg error">{err}</p>}

      <div className="mb-cards">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && list.length === 0 && (
          <div className="mb-empty">
            <svg viewBox="0 0 150 120" aria-hidden="true">
              <rect x="30" y="52" width="90" height="52" rx="6" fill="#e9dcff" />
              <rect x="40" y="66" width="22" height="38" rx="3" fill="#a78bfa" />
              <path d="M24 30h102l8 24H16z" fill="#c4b5fd" />
              <path d="M20 54q10 10 20 0q10 10 20 0q10 10 20 0q10 10 20 0q10 10 20 0" fill="none" stroke="#7c3aed" strokeWidth="3" />
            </svg>
            <b>No businesses yet</b>
            <p>Create your first business to start listing services and getting leads.</p>
            <button className="mb-create small" onClick={() => setForm('new')}><Plus size={16} /> Create Business</button>
          </div>
        )}
        {list.map((b) => {
          const open = b.status === 'active';
          return (
            <article className="mb-card" key={b.id}>
              <div className="mb-top">
                <span className="mb-logo">{b.logo_url ? <img src={b.logo_url} alt="" /> : <Briefcase size={26} />}</span>
                {b.verified && <span className="mb-ver"><BadgeCheck size={15} /> Verified Business</span>}
                <div className="mb-more">
                  <button onClick={() => setMenuId(menuId === b.id ? null : b.id)} aria-label="More options"><MoreHorizontal size={18} /></button>
                  {menuId === b.id && (
                    <div className="mb-menu">
                      <button onClick={() => { setMenuId(null); setForm(b); }}><Pencil size={14} /> Edit</button>
                      <button onClick={() => { setMenuId(null); setOrdBiz(b); }}><ShoppingBag size={14} /> Orders</button>
                      <button className="del" onClick={() => { setMenuId(null); remove(b); }}><Trash2 size={14} /> Delete</button>
                    </div>
                  )}
                </div>
              </div>
              <h2 className="mb-name">{b.name}</h2>
              <div className="mb-info">
                <span><Briefcase size={15} /> {b.category?.name || 'Uncategorised'}</span>
                {b.city && <span><MapPin size={15} /> {b.city}</span>}
                <span className={open ? 'ok' : 'closed'}><i /> {open ? 'Open' : STATUS[b.status] || 'Closed'}</span>
              </div>
              <i className="mb-rule" aria-hidden="true" />
              {b.about && <p className="mb-about">{b.about}</p>}
              <div className="mb-tiles">
                <button onClick={() => onOpen(b.id)}><Eye size={20} />View</button>
                <button onClick={() => setInbox(b)}><Search size={20} />Enquiries</button>
                <button onClick={() => setManaging(b)}><Settings size={20} />Services</button>
                <button onClick={() => setProdBiz(b)}><Package size={20} />Products</button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="mb-grow">
        <svg viewBox="0 0 90 80" className="mb-bag" aria-hidden="true">
          <path d="M30 22v-8a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v8" fill="none" stroke="#6d28d9" strokeWidth="5" />
          <rect x="8" y="22" width="64" height="44" rx="9" fill="#7c3aed" />
          <rect x="8" y="40" width="64" height="5" fill="#5b21b6" />
          <rect x="35" y="37" width="10" height="12" rx="2" fill="#fbbf24" />
          <path d="M58 44l22-10v32L58 56z" fill="#fbbf24" />
          <rect x="54" y="44" width="8" height="12" rx="2" fill="#f59e0b" />
        </svg>
        <div className="mb-grow-txt"><b>Grow Your Business</b><p>List more services, get more leads and grow your network.</p></div>
        <button className="mb-prem" onClick={() => go && go('membership')}>Go Premium <ArrowRight size={14} /></button>
      </section>
    </div>
  );
}
