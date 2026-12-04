import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Users, Building2, Flag, Tag, Crown, ScrollText, Trash2, Search, LayoutGrid, Check, X, BarChart3, FileText, History, ArrowRight, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { setupError, money } from '../../lib/util';

const fail = (e) => setupError(e, 'The admin area', 'phase15_admin.sql');
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const rpc = (name, args) => supabase.rpc(name, args);

const CONTENT = {
  posts: { label: 'Posts', col: 'body' },
  products: { label: 'Products', col: 'title' },
  jobs: { label: 'Jobs', col: 'title' },
  events: { label: 'Events', col: 'title' },
  courses: { label: 'Courses', col: 'title' },
  partnerships: { label: 'Partnerships', col: 'title' },
};

function Tile({ label, value, sub, onClick }) {
  return (
    <button className="d-tile d-tile-btn" onClick={onClick} disabled={!onClick}>
      <b>{value}</b>
      <small>{label}</small>
      {sub && <em>{sub}</em>}
    </button>
  );
}

function ago(iso) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}

function Stat({ icon: Icon, value, label, sub, onClick }) {
  return (
    <button className="ad-stat" onClick={onClick} disabled={!onClick}>
      <span><Icon size={20} /></span>
      <div><b>{value}</b><small>{label}</small>{sub && <em>{sub}</em>}</div>
    </button>
  );
}

/* ---------- Overview ---------- */
function Overview({ setTab }) {
  const [s, setS] = useState(null);
  const [log, setLog] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    rpc('admin_stats').then(({ data, error }) => (error ? setErr(fail(error)) : setS(data)));
    supabase.from('admin_log').select('id,action,detail,created_at').order('created_at', { ascending: false }).limit(3).then(({ data }) => setLog(data || []));
  }, []);
  if (err) return <p className="msg error">{err}</p>;
  if (!s) return <p className="d-sub">Loading…</p>;
  return (
    <>
      <section className="ad-card">
        <div className="ad-h"><span><BarChart3 size={22} /> Platform Overview</span></div>
        <div className="ad-grid">
          <Stat icon={FileText} value={s.reported_posts} label="Reported Posts" onClick={() => setTab('reports')} />
          <Stat icon={Tag} value={s.pending_categories} label="Categories to Approve" onClick={() => setTab('categories')} />
          <Stat icon={Users} value={s.pending_memberships} label="Membership Requests" onClick={() => setTab('membership')} />
          <div className="ad-stat ok"><span><ShieldCheck size={20} /></span><div><small>Platform Status</small><b className="act"><i /> Active</b><em>Data connected</em></div></div>
        </div>
        <div className="ad-mini">
          {[['Members', s.members, 'members'], ['Businesses', s.businesses, 'businesses'], ['Products', s.products], ['Orders', s.orders], ['Posts', s.posts], ['Jobs', s.jobs], ['Events', s.events], ['Courses', s.courses]].map(([l, v, t]) => (
            <button key={l} disabled={!t} onClick={() => t && setTab(t)}><b>{v}</b><small>{l}</small></button>
          ))}
        </div>
        <p className="d-note">{s.paid_members} member{s.paid_members === 1 ? '' : 's'} on a paid plan · {s.verified} verified business{s.verified === 1 ? '' : 'es'}</p>
      </section>

      <section className="ad-card">
        <div className="ad-h"><span><CheckCircle2 size={22} /> Quick Actions</span></div>
        <div className="ad-quick">
          {[['Verify Businesses', ShieldCheck, 'businesses'], ['Manage Categories', Tag, 'categories'], ['View Reports', BarChart3, 'reports'], ['Check Logs', FileText, 'log']].map(([l, Ic, t]) => (
            <button key={l} onClick={() => setTab(t)}><span><Ic size={20} /></span>{l}</button>
          ))}
        </div>
      </section>

      <section className="ad-card">
        <div className="ad-h"><span><History size={22} /> Recent Activities</span><button onClick={() => setTab('log')}>View All <ArrowRight size={15} /></button></div>
        {log.length === 0 && <p className="d-sub">No admin actions yet.</p>}
        {log.map((l) => (
          <div className="ad-act" key={l.id}><CheckCircle2 size={18} /><span>{l.action}{l.detail ? `: ${l.detail}` : ''}</span><small>{ago(l.created_at)}</small></div>
        ))}
      </section>

      <div className="ad-foot"><Crown size={34} /><p><b>Grow a Trusted Community</b><br />Keep the platform safe, secure and valuable for everyone.</p></div>
    </>
  );
}

/* ---------- Reports ---------- */
function Reports() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const r = await supabase.from('post_reports').select('post_id,reason,created_at').order('created_at', { ascending: false }).limit(300);
    if (r.error) return setErr(fail(r.error));
    const by = {};
    (r.data || []).forEach((x) => { by[x.post_id] = by[x.post_id] || { id: x.post_id, count: 0, reasons: [], last: x.created_at }; by[x.post_id].count += 1; if (x.reason) by[x.post_id].reasons.push(x.reason); });
    const ids = Object.keys(by);
    let posts = {};
    if (ids.length) {
      const p = await supabase.from('posts').select('id,body,image_url,author_id').in('id', ids);
      const authors = [...new Set((p.data || []).map((x) => x.author_id))];
      const a = authors.length ? await supabase.from('profiles').select('id,full_name').in('id', authors) : { data: [] };
      const names = Object.fromEntries((a.data || []).map((x) => [x.id, x.full_name]));
      posts = Object.fromEntries((p.data || []).map((x) => [x.id, { ...x, author: names[x.author_id] }]));
    }
    setErr('');
    setRows(Object.values(by).sort((a, b) => b.count - a.count).map((x) => ({ ...x, post: posts[x.id] })));
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (r) => {
    if (!window.confirm('Delete this post permanently?')) return;
    const { error } = await rpc('admin_remove', { p_table: 'posts', p_id: r.id });
    if (error) setErr(fail(error)); else load();
  };
  const dismiss = async (r) => {
    const { error } = await rpc('admin_dismiss_reports', { p_post: r.id });
    if (error) setErr(fail(error)); else load();
  };

  return (
    <div className="d-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><Flag size={22} /><p>No reported posts. All clear.</p></div>}
      {(rows || []).map((r) => (
        <div className="d-card col" key={r.id}>
          <div className="d-card-main">
            <b>{r.count} report{r.count > 1 ? 's' : ''} · {r.post?.author || 'Unknown author'}</b>
            {r.post ? <p>{r.post.body || '(photo post)'}</p> : <p>Post already removed.</p>}
            {r.post?.image_url && <img className="d-post-img" src={r.post.image_url} alt="" />}
            {r.reasons.length > 0 && <small>Reasons: {[...new Set(r.reasons)].slice(0, 5).join(' · ')}</small>}
          </div>
          <div className="d-card-actions wrap">
            {r.post && <button className="btn btn-primary d-small" onClick={() => remove(r)}>Delete post</button>}
            <button className="btn btn-outline d-small" onClick={() => dismiss(r)}>Dismiss reports</button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Businesses ---------- */
function Businesses() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [owners, setOwners] = useState({});
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    let query = supabase.from('businesses').select('id,name,city,status,verified,owner_id,created_at').order('created_at', { ascending: false }).limit(60);
    const term = q.trim().replace(/[%,()]/g, ' ');
    if (term) query = query.or(`name.ilike.%${term}%,city.ilike.%${term}%`);
    const { data, error } = await query;
    if (error) return setErr(fail(error));
    setErr('');
    setRows(data || []);
    const ids = [...new Set((data || []).map((b) => b.owner_id))];
    if (ids.length) {
      const o = await supabase.from('profiles').select('id,full_name').in('id', ids);
      setOwners(Object.fromEntries((o.data || []).map((x) => [x.id, x.full_name])));
    }
  }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const act = async (name, args) => {
    const { error } = await rpc(name, args);
    if (error) setErr(fail(error)); else load();
  };
  const remove = (b) => window.confirm(`Delete "${b.name}" and everything under it?`) && act('admin_remove', { p_table: 'businesses', p_id: b.id });

  return (
    <div>
      <label className="d-search"><Search size={18} /><input placeholder="Search businesses…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {err && <p className="msg error">{err}</p>}
      <div className="d-list">
        {rows.map((b) => (
          <div className="d-card col" key={b.id}>
            <div className="d-card-main">
              <b>{b.name} {b.verified && <ShieldCheck size={16} className="d-verified" />}</b>
              <small>Owner: {owners[b.owner_id] || '—'} · {b.city || 'No city'} · {day(b.created_at)}</small>
            </div>
            <div className="d-card-actions wrap">
              <button className={`btn d-small ${b.verified ? 'btn-outline' : 'btn-primary'}`} onClick={() => act('admin_set_verified', { p_id: b.id, p_value: !b.verified })}>{b.verified ? 'Remove verification' : 'Verify'}</button>
              <select className="d-select" value={b.status} onChange={(e) => act('admin_set_business_status', { p_id: b.id, p_status: e.target.value })} aria-label="Status">
                <option value="active">Open</option>
                <option value="temporarily_closed">Temporarily closed</option>
                <option value="permanently_closed">Permanently closed</option>
              </select>
              <button className="d-icon" onClick={() => remove(b)} aria-label="Delete business"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
        {rows.length === 0 && !err && <p className="d-sub">No businesses found.</p>}
      </div>
    </div>
  );
}

/* ---------- Categories ---------- */
function Categories({ userId }) {
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('categories').select('*').order('status').order('name');
    if (error) return setErr(fail(error));
    setErr('');
    setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const setStatus = async (c, status) => {
    const { error } = await supabase.from('categories').update({ status }).eq('id', c.id);
    if (error) setErr(fail(error)); else load();
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    const { error } = await supabase.from('categories').delete().eq('id', c.id);
    if (error) setErr(fail(error)); else load();
  };
  const add = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('categories').insert({ name: name.trim(), status: 'approved', created_by: userId });
    if (error) return setErr(fail(error));
    setName('');
    load();
  };
  const pending = rows.filter((c) => c.status === 'pending');
  const rest = rows.filter((c) => c.status !== 'pending');

  return (
    <div>
      {err && <p className="msg error">{err}</p>}
      <form className="d-pform" onSubmit={add}>
        <h3>Add a category</h3>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" maxLength={60} />
        <button className="btn btn-primary" disabled={!name.trim()}>Add</button>
      </form>
      <h3 className="d-h">Waiting for approval ({pending.length})</h3>
      <div className="d-list tight">
        {pending.length === 0 && <p className="d-sub">Nothing waiting.</p>}
        {pending.map((c) => (
          <div className="d-card" key={c.id}>
            <div className="d-card-main"><b>{c.name}</b><small>Suggested {day(c.created_at)}</small></div>
            <div className="d-card-actions">
              <button className="btn btn-primary d-small" onClick={() => setStatus(c, 'approved')}><Check size={14} /> Approve</button>
              <button className="btn btn-outline d-small" onClick={() => setStatus(c, 'rejected')}><X size={14} /> Reject</button>
            </div>
          </div>
        ))}
      </div>
      <h3 className="d-h">All categories</h3>
      <div className="d-list tight">
        {rest.map((c) => (
          <div className="d-card" key={c.id}>
            <div className="d-card-main"><b>{c.name}</b><small>{c.status}</small></div>
            <div className="d-card-actions"><button className="d-icon" onClick={() => remove(c)} aria-label="Delete category"><Trash2 size={16} /></button></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Membership requests ---------- */
function MembershipRequests() {
  const [rows, setRows] = useState(null);
  const [plans, setPlans] = useState({});
  const [names, setNames] = useState({});
  const [amount, setAmount] = useState({});
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      supabase.from('membership_requests').select('*').order('created_at', { ascending: false }).limit(60),
      supabase.from('membership_plans').select('id,name,price_month'),
    ]);
    if (r.error) return setErr(fail(r.error));
    setErr('');
    setRows(r.data || []);
    setPlans(Object.fromEntries((p.data || []).map((x) => [x.id, x])));
    const ids = [...new Set((r.data || []).map((x) => x.user_id))];
    if (ids.length) {
      const n = await supabase.from('profiles').select('id,full_name').in('id', ids);
      setNames(Object.fromEntries((n.data || []).map((x) => [x.id, x.full_name])));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const approve = async (r) => {
    const pl = plans[r.plan];
    const paid = amount[r.id] !== undefined && amount[r.id] !== '' ? Number(amount[r.id]) : pl.price_month * r.months;
    if (!window.confirm(`Activate ${pl.name} for ${names[r.user_id] || 'this member'} (${r.months} month(s)), payment received ${money(paid)}?`)) return;
    const { error } = await rpc('admin_approve_membership', { p_request: r.id, p_amount: paid });
    if (error) setErr(fail(error)); else load();
  };
  const reject = async (r) => {
    const { error } = await rpc('admin_reject_membership', { p_request: r.id });
    if (error) setErr(fail(error)); else load();
  };

  return (
    <div className="d-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><Crown size={22} /><p>No membership requests.</p></div>}
      {(rows || []).map((r) => {
        const pl = plans[r.plan] || { name: r.plan, price_month: 0 };
        return (
          <div className="d-card col" key={r.id}>
            <div className="d-card-main">
              <b>{names[r.user_id] || 'Member'} · {pl.name} × {r.months} month{r.months > 1 ? 's' : ''} <span className={`d-status pr-${r.status === 'approved' ? 'accepted' : r.status === 'rejected' ? 'declined' : 'pending'}`}>{r.status}</span></b>
              <small>{day(r.created_at)} · expected {money(pl.price_month * r.months)}</small>
              {r.note && <p>{r.note}</p>}
            </div>
            {r.status === 'pending' && (
              <div className="d-card-actions wrap">
                <input className="d-amount" type="number" min="0" placeholder={`Paid ₹${pl.price_month * r.months}`} value={amount[r.id] ?? ''} onChange={(e) => setAmount({ ...amount, [r.id]: e.target.value })} aria-label="Amount received" />
                <button className="btn btn-primary d-small" onClick={() => approve(r)}>Payment received · activate</button>
                <button className="btn btn-outline d-small" onClick={() => reject(r)}>Reject</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Members ---------- */
function Members() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [plans, setPlans] = useState({});
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    let query = supabase.from('profiles').select('id,full_name,created_at,referral_code').order('created_at', { ascending: false }).limit(50);
    const term = q.trim().replace(/[%,()]/g, ' ');
    if (term) query = query.or(`full_name.ilike.%${term}%,referral_code.ilike.%${term}%`);
    const { data, error } = await query;
    if (error) return setErr(fail(error));
    setErr('');
    setRows(data || []);
    const ids = (data || []).map((x) => x.id);
    if (ids.length) {
      const m = await supabase.from('memberships').select('user_id,plan,expires_at').in('user_id', ids);
      setPlans(Object.fromEntries((m.data || []).filter((x) => new Date(x.expires_at) > new Date()).map((x) => [x.user_id, x.plan])));
    }
  }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const adjust = async (m) => {
    const amt = window.prompt(`Add (or subtract with -) reward credits for ${m.full_name || 'this member'}:`, '50');
    if (amt === null) return;
    const n = Number(amt);
    if (!n) return setErr('Enter a number other than 0.');
    const note = window.prompt('Reason (shown to the member):', 'Goodwill credit') || '';
    const { error } = await rpc('admin_adjust_credits', { p_user: m.id, p_amount: n, p_note: note });
    if (error) setErr(fail(error)); else setErr('');
  };

  return (
    <div>
      <label className="d-search"><Search size={18} /><input placeholder="Search by name or referral code…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {err && <p className="msg error">{err}</p>}
      <div className="d-list tight">
        {rows.map((m) => (
          <div className="d-card" key={m.id}>
            <div className="d-card-main">
              <b>{m.full_name || '(no name)'} {plans[m.id] && <span className="d-tag">{plans[m.id]}</span>}</b>
              <small>Joined {day(m.created_at)} · {m.referral_code}</small>
            </div>
            <div className="d-card-actions"><button className="btn btn-outline d-small" onClick={() => adjust(m)}>Adjust credits</button></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Content moderation ---------- */
function Content() {
  const [type, setType] = useState('posts');
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const col = CONTENT[type].col;
    const { data, error } = await supabase.from(type).select(`id,${col},created_at`).order('created_at', { ascending: false }).limit(40);
    if (error) return setErr(fail(error));
    setErr('');
    setRows(data || []);
  }, [type]);
  useEffect(() => { load(); }, [load]);
  const remove = async (r) => {
    if (!window.confirm('Remove this item permanently?')) return;
    const { error } = await rpc('admin_remove', { p_table: type, p_id: r.id });
    if (error) setErr(fail(error)); else load();
  };
  return (
    <div>
      <div className="d-chips">
        {Object.entries(CONTENT).map(([k, v]) => <button key={k} className={`d-chip ${type === k ? 'on' : ''}`} onClick={() => setType(k)}>{v.label}</button>)}
      </div>
      {err && <p className="msg error">{err}</p>}
      <div className="d-list tight">
        {rows.length === 0 && !err && <p className="d-sub">Nothing here.</p>}
        {rows.map((r) => (
          <div className="d-card" key={r.id}>
            <div className="d-card-main"><b className="d-clip">{r[CONTENT[type].col] || '(photo)'}</b><small>{day(r.created_at)}</small></div>
            <div className="d-card-actions"><button className="d-icon" onClick={() => remove(r)} aria-label="Remove"><Trash2 size={16} /></button></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Log ---------- */
function Log() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    supabase.from('admin_log').select('*').order('created_at', { ascending: false }).limit(100).then(({ data, error }) => (error ? setErr(fail(error)) : setRows(data || [])));
  }, []);
  return (
    <div className="d-list tight">
      {err && <p className="msg error">{err}</p>}
      {rows && rows.length === 0 && <p className="d-sub">No admin actions yet.</p>}
      {(rows || []).map((l) => (
        <div className="d-card" key={l.id}>
          <div className="d-card-main"><b>{l.action}</b><small>{new Date(l.created_at).toLocaleString('en-IN')} {l.detail ? `· ${l.detail}` : ''}</small></div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
const TABS = [
  ['overview', 'Overview', LayoutGrid],
  ['reports', 'Reports', Flag],
  ['businesses', 'Businesses', Building2],
  ['categories', 'Categories', Tag],
  ['membership', 'Membership', Crown],
  ['members', 'Members', Users],
  ['content', 'Content', Trash2],
  ['log', 'Log', ScrollText],
];

export default function AdminView({ user }) {
  const [ok, setOk] = useState(null); // null loading | true | false
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle().then(({ data, error }) => {
      if (error) { setErr(fail(error)); setOk(false); } else setOk(!!data);
    });
  }, [user.id]);

  if (ok === null) return <p className="d-sub">Loading…</p>;
  if (!ok) return <div className="dk ad"><section className="dk-hero"><div><h1>Admin Panel</h1></div></section>{err ? <p className="msg error">{err}</p> : <p className="msg error">You do not have access to this area.</p>}</div>;

  return (
    <div className="dk ad">
      <section className="dk-hero center">
        <span className="ad-shield"><ShieldCheck size={46} /></span>
        <div>
          <h1>Admin Panel</h1>
          <p>Moderation • Verification • Platform Overview</p>
        </div>
      </section>
      <div className="ad-tabs">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}><Icon size={15} /> {label}</button>
        ))}
      </div>
      <div className="ad-body">
        {tab === 'overview' && <Overview setTab={setTab} />}
        {tab === 'reports' && <Reports />}
        {tab === 'businesses' && <Businesses />}
        {tab === 'categories' && <Categories userId={user.id} />}
        {tab === 'membership' && <MembershipRequests />}
        {tab === 'members' && <Members />}
        {tab === 'content' && <Content />}
        {tab === 'log' && <Log />}
      </div>
    </div>
  );
}
