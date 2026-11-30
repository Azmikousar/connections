import { useCallback, useEffect, useState } from 'react';
import { Handshake, Search, ArrowLeft, Plus, X, Trash2, MapPin, Building2, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCategories } from '../../lib/db';
import { openConversation, chatError } from '../../lib/chat';
import { setupError } from '../../lib/util';

const KINDS = {
  partner: 'Business partner',
  co_founder: 'Co-founder',
  supplier: 'Supplier',
  distributor: 'Distributor',
  investor: 'Investor',
  investment: 'Investment opportunity',
};
const REQ = { pending: 'Pending', accepted: 'Accepted', declined: 'Declined' };
const fail = (e) => setupError(e, 'Partnerships', 'phase12_partnerships.sql');

const contactHref = (c) => (!c ? null : c.includes('@') ? `mailto:${c}` : /^[+\d][\d\s()+-]{6,}$/.test(c) ? `tel:${c.replace(/[^+\d]/g, '')}` : null);

function Card({ p, onOpen, extra }) {
  return (
    <div className="d-card click" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <span className="d-card-ico"><Handshake size={22} /></span>
      <div className="d-card-main">
        <b>{p.title} {p.status === 'closed' && <span className="d-status a-rejected">Closed</span>}</b>
        <div className="d-tags">
          <span className="d-tag">{KINDS[p.kind]}</span>
          {p.city && <span className="d-tag"><MapPin size={11} /> {p.city}</span>}
          {p.category?.name && <span className="d-tag">{p.category.name}</span>}
        </div>
        {extra}
      </div>
    </div>
  );
}

/* ---------- Request modal ---------- */
function RequestModal({ p, user, name, onClose, onDone }) {
  const [f, setF] = useState({ contact: user.email || '', message: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('partnership_requests').insert({
      partnership_id: p.id, sender_id: user.id, sender_name: name, contact: f.contact.trim() || null, message: f.message.trim(),
    });
    setBusy(false);
    if (error) setErr(fail(error));
    else onDone();
  };
  return (
    <div className="d-overlay center" onClick={onClose}>
      <form className="d-sheet form" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="d-sheet-head">
          <h3>Collaboration request</h3>
          <button type="button" className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="d-sub">{p.title}</p>
        <label className="d-field"><span>Introduce yourself and your idea *</span>
          <textarea required rows={5} maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Who you are, what you offer, and why this is a good match…" /></label>
        <label className="d-field"><span>How should they reach you?</span>
          <input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} maxLength={120} placeholder="Phone or email" /></label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
      </form>
    </div>
  );
}

/* ---------- Requests received for one listing ---------- */
function Requests({ p, user, onBack, onChat, bizOwned }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('partnership_requests').select('*').eq('partnership_id', p.id).order('created_at', { ascending: false });
    setLoading(false);
    if (error) setErr(fail(error));
    else { setErr(''); setRows(data || []); }
  }, [p.id]);
  useEffect(() => { load(); }, [load]);

  const answer = async (r, status) => {
    const { error } = await supabase.from('partnership_requests').update({ status }).eq('id', r.id);
    if (error) setErr(fail(error));
    else load();
  };
  const chat = async (r) => {
    try {
      onChat(await openConversation({ businessId: p.business_id, ownerId: user.id, customerId: r.sender_id, customerName: r.sender_name }));
    } catch (e) {
      setErr(chatError(e));
    }
  };

  return (
    <div>
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> My listings</button>
      <h2 className="d-title">Requests</h2>
      <p className="d-sub">{p.title}</p>
      {err && <p className="msg error">{err}</p>}
      <div className="d-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && <div className="d-empty"><Users size={22} /><p>No requests yet.</p></div>}
        {rows.map((r) => {
          const href = contactHref(r.contact);
          return (
            <div className="d-card col" key={r.id}>
              <div className="d-card-main">
                <b>{r.sender_name || 'Someone'} <span className={`d-status pr-${r.status}`}>{REQ[r.status]}</span></b>
                <small>{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
                <p>{r.message}</p>
                {r.contact && (href ? <a className="d-link" href={href}>{r.contact}</a> : <small>{r.contact}</small>)}
              </div>
              <div className="d-card-actions wrap">
                {p.business_id && bizOwned && <button className="btn btn-outline d-small" onClick={() => chat(r)}>Chat</button>}
                {r.status !== 'accepted' && <button className="btn btn-primary d-small" onClick={() => answer(r, 'accepted')}>Accept</button>}
                {r.status !== 'declined' && <button className="btn btn-outline d-small" onClick={() => answer(r, 'declined')}>Decline</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Create / edit ---------- */
function ListingForm({ userId, businesses, initial, cats, onDone, onCancel }) {
  const [f, setF] = useState({
    kind: initial?.kind || 'partner',
    title: initial?.title || '',
    description: initial?.description || '',
    city: initial?.city || '',
    category_id: initial?.category_id || '',
    business_id: initial?.business_id || '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const row = {
      kind: f.kind,
      title: f.title.trim(),
      description: f.description.trim() || null,
      city: f.city.trim() || null,
      category_id: f.category_id || null,
      business_id: f.business_id || null,
    };
    const { error } = initial ? await supabase.from('partnerships').update(row).eq('id', initial.id) : await supabase.from('partnerships').insert({ ...row, owner_id: userId });
    setBusy(false);
    if (error) setErr(fail(error));
    else onDone();
  };

  return (
    <form className="d-pform" onSubmit={submit}>
      <div className="d-form-head">
        <h3>{initial ? 'Edit listing' : 'Post an opportunity'}</h3>
        <button type="button" className="d-icon" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      <label className="d-field"><span>I am looking for / offering *</span>
        <select value={f.kind} onChange={set('kind')}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="d-field"><span>Title *</span>
        <input required minLength={3} maxLength={120} value={f.title} onChange={set('title')} placeholder="e.g. Looking for a packaging supplier" /></label>
      <label className="d-field"><span>Details</span>
        <textarea rows={5} maxLength={3000} value={f.description} onChange={set('description')} placeholder="What you need or offer, requirements, terms…" /></label>
      <div className="d-two">
        <label className="d-field"><span>City</span><input value={f.city} onChange={set('city')} /></label>
        <label className="d-field"><span>Industry</span>
          <select value={f.category_id} onChange={set('category_id')}>
            <option value="">Any</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
      </div>
      <label className="d-field"><span>Post as</span>
        <select value={f.business_id} onChange={set('business_id')}>
          <option value="">Myself</option>
          {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
      {err && <p className="msg error">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Post'}</button>
    </form>
  );
}

/* ---------- Listing page ---------- */
function ListingPage({ id, user, name, onBack, onOpenBusiness, onChat, onToast }) {
  const [p, setP] = useState(null);
  const [owner, setOwner] = useState(null);
  const [biz, setBiz] = useState(null);
  const [mine, setMine] = useState(null);
  const [err, setErr] = useState('');
  const [asking, setAsking] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('partnerships').select('*, category:categories(name)').eq('id', id).maybeSingle();
    if (error) return setErr(fail(error));
    if (!data) return setErr('This listing is no longer available.');
    setP(data);
    const [o, b, r] = await Promise.all([
      supabase.from('profiles').select('full_name').eq('id', data.owner_id).maybeSingle(),
      data.business_id ? supabase.from('businesses').select('id,name,owner_id,status').eq('id', data.business_id).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from('partnership_requests').select('id,status').eq('partnership_id', id).eq('sender_id', user.id).maybeSingle(),
    ]);
    setOwner(o.data);
    setBiz(b.data);
    setMine(r.data || null);
  }, [id, user.id]);
  useEffect(() => { load(); }, [load]);

  if (err) return <div><button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Partnerships</button><p className="msg error">{err}</p></div>;
  if (!p) return <p className="d-sub">Loading…</p>;

  const own = p.owner_id === user.id;
  const message = async () => {
    try {
      onChat(await openConversation({ businessId: biz.id, ownerId: biz.owner_id, customerId: user.id, customerName: name }));
    } catch (e) {
      onToast(chatError(e));
    }
  };

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Partnerships</button>
      <h2 className="d-title">{p.title}</h2>
      <div className="d-tags">
        <span className="d-tag">{KINDS[p.kind]}</span>
        {p.city && <span className="d-tag"><MapPin size={11} /> {p.city}</span>}
        {p.category?.name && <span className="d-tag">{p.category.name}</span>}
      </div>
      {p.status === 'closed' && <p className="msg info">This opportunity is closed.</p>}
      <p className="d-sub">Posted by <b>{owner?.full_name || 'a member'}</b></p>
      {biz && (
        <button className="d-seller" onClick={() => onOpenBusiness(biz.id)}>
          <span className="d-card-ico"><Building2 size={20} /></span>
          <span><small>On behalf of</small><b>{biz.name}</b></span>
        </button>
      )}
      {p.description && <p className="d-prod-desc">{p.description}</p>}

      {own ? (
        <p className="msg info">This is your listing. Manage it under Partnerships → My listings.</p>
      ) : mine ? (
        <p className="msg info">You sent a request · status: <b>{REQ[mine.status]}</b></p>
      ) : (
        <div className="d-buy">
          <button className="btn btn-primary" disabled={p.status !== 'open'} onClick={() => setAsking(true)}>Send collaboration request</button>
          {biz && biz.status === 'active' && <button className="btn btn-outline" onClick={message}>Message</button>}
        </div>
      )}
      {asking && <RequestModal p={p} user={user} name={name} onClose={() => setAsking(false)} onDone={() => { setAsking(false); onToast('Request sent'); load(); }} />}
    </div>
  );
}

/* ---------- My listings ---------- */
function MyListings({ user, cats, startNew, onChat }) {
  const [rows, setRows] = useState(null);
  const [biz, setBiz] = useState([]);
  const [counts, setCounts] = useState({});
  const [err, setErr] = useState('');
  const [form, setForm] = useState(startNew ? 'new' : null);
  const [viewing, setViewing] = useState(null);

  const load = useCallback(async () => {
    const [l, b] = await Promise.all([
      supabase.from('partnerships').select('*, category:categories(name)').eq('owner_id', user.id).order('created_at', { ascending: false }),
      supabase.from('businesses').select('id,name').eq('owner_id', user.id),
    ]);
    if (l.error) return setErr(fail(l.error));
    setErr('');
    setRows(l.data || []);
    setBiz(b.data || []);
    if (l.data && l.data.length) {
      const r = await supabase.from('partnership_requests').select('partnership_id,status').in('partnership_id', l.data.map((x) => x.id));
      const c = {};
      (r.data || []).forEach((x) => { c[x.partnership_id] = c[x.partnership_id] || { all: 0, fresh: 0 }; c[x.partnership_id].all += 1; if (x.status === 'pending') c[x.partnership_id].fresh += 1; });
      setCounts(c);
    }
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (p) => { await supabase.from('partnerships').update({ status: p.status === 'open' ? 'closed' : 'open' }).eq('id', p.id); load(); };
  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.title}" and its requests?`)) return;
    await supabase.from('partnerships').delete().eq('id', p.id);
    load();
  };

  if (viewing) return <Requests p={viewing} user={user} bizOwned={biz.some((b) => b.id === viewing.business_id)} onChat={onChat} onBack={() => { setViewing(null); load(); }} />;
  if (form) return <ListingForm userId={user.id} businesses={biz} cats={cats} initial={form === 'new' ? null : form} onCancel={() => setForm(null)} onDone={() => { setForm(null); load(); }} />;

  return (
    <div>
      {err && <p className="msg error">{err}</p>}
      <button className="btn btn-primary d-cta left" onClick={() => setForm('new')}><Plus size={18} /> Post an opportunity</button>
      <div className="d-list">
        {!rows && !err && <p className="d-sub">Loading…</p>}
        {rows && rows.length === 0 && <div className="d-empty"><Handshake size={22} /><p>Post what you are looking for: a partner, supplier, investor…</p></div>}
        {(rows || []).map((p) => (
          <div className={`d-card col ${p.status === 'open' ? '' : 'off'}`} key={p.id}>
            <div className="d-card-main">
              <b>{p.title} {p.status === 'closed' && <span className="d-status a-rejected">Closed</span>}</b>
              <div className="d-tags"><span className="d-tag">{KINDS[p.kind]}</span>{p.city && <span className="d-tag">{p.city}</span>}</div>
            </div>
            <div className="d-card-actions wrap">
              <button className="btn btn-primary d-small" onClick={() => setViewing(p)}>
                Requests ({(counts[p.id] && counts[p.id].all) || 0}{counts[p.id] && counts[p.id].fresh ? `, ${counts[p.id].fresh} new` : ''})
              </button>
              <button className="btn btn-outline d-small" onClick={() => setForm(p)}>Edit</button>
              <button className="btn btn-outline d-small" onClick={() => toggle(p)}>{p.status === 'open' ? 'Close' : 'Reopen'}</button>
              <button className="d-icon" onClick={() => remove(p)} aria-label="Delete listing"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Requests I sent ---------- */
function Sent({ user, onOpen }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    supabase.from('partnership_requests').select('id,status,created_at,partnership:partnerships(id,title,kind)').eq('sender_id', user.id).order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setErr(fail(error)) : setRows(data || [])));
  }, [user.id]);
  useEffect(load, [load]);
  const withdraw = async (r) => {
    if (!window.confirm('Withdraw this request?')) return;
    await supabase.from('partnership_requests').delete().eq('id', r.id);
    load();
  };
  return (
    <div className="d-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><Handshake size={22} /><p>You have not sent any requests yet.</p></div>}
      {(rows || []).map((r) => (
        <div className="d-card col" key={r.id}>
          <div className="d-card-main">
            <b>{r.partnership?.title || 'Listing removed'} <span className={`d-status pr-${r.status}`}>{REQ[r.status]}</span></b>
            <small>{r.partnership ? KINDS[r.partnership.kind] : ''} · {new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
          </div>
          <div className="d-card-actions wrap">
            {r.partnership && <button className="btn btn-outline d-small" onClick={() => onOpen(r.partnership.id)}>View</button>}
            {r.status === 'pending' && <button className="btn btn-outline d-small" onClick={() => withdraw(r)}>Withdraw</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
export default function PartnershipsView({ user, name, intent, onOpenBusiness, onChat, onToast }) {
  const cats = useCategories();
  const [tab, setTab] = useState(intent && intent.tab ? intent.tab : intent && intent.create ? 'mine' : 'browse');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if (tab !== 'browse' || openId) return undefined;
    setLoading(true);
    const t = setTimeout(async () => {
      let query = supabase.from('partnerships').select('*, category:categories(name)').eq('status', 'open').neq('owner_id', user.id).order('created_at', { ascending: false }).limit(60);
      const term = q.trim().replace(/[%,()]/g, ' ');
      if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,city.ilike.%${term}%`);
      if (kind) query = query.eq('kind', kind);
      const { data, error } = await query;
      setLoading(false);
      if (error) setErr(fail(error));
      else { setErr(''); setRows(data || []); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, kind, tab, openId, user.id]);

  if (openId) return <ListingPage id={openId} user={user} name={name} onBack={() => setOpenId(null)} onOpenBusiness={onOpenBusiness} onChat={onChat} onToast={onToast} />;

  return (
    <div>
      <h2 className="d-title">Partnerships</h2>
      <p className="d-sub">Find partners, suppliers, distributors, co-founders and investors.</p>

      <div className="d-tabsbar" role="tablist">
        {[['browse', 'Browse'], ['mine', 'My listings'], ['sent', 'My requests']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'mine' && <MyListings user={user} cats={cats} startNew={!!(intent && intent.create)} onChat={onChat} />}
      {tab === 'sent' && <Sent user={user} onOpen={setOpenId} />}
      {tab === 'browse' && (
        <>
          <label className="d-search">
            <Search size={18} />
            <input placeholder="Search opportunities…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="d-chips">
            {Object.entries(KINDS).map(([k, v]) => (
              <button key={k} className={`d-chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(kind === k ? '' : k)}>{v}</button>
            ))}
          </div>
          {err && <p className="msg error d-gap">{err}</p>}
          {loading && <p className="d-sub d-gap">Loading…</p>}
          {!loading && !err && rows.length === 0 && <div className="d-empty"><Handshake size={22} /><p>No opportunities yet. Post the first one from My listings.</p></div>}
          <div className="d-list">
            {rows.map((p) => <Card key={p.id} p={p} onOpen={() => setOpenId(p.id)} />)}
          </div>
        </>
      )}
    </div>
  );
}
