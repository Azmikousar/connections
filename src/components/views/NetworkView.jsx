import { useEffect, useMemo, useState } from 'react';
import { Users, UserPlus, Search, Check, Clock, X, UserCheck, MapPin, Compass, Handshake, Send, Link2, Mail, Star } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConnections } from '../People.jsx';
import Avatar from '../Avatar.jsx';

async function fetchProfiles(builder) {
  const full = 'id,full_name,avatar_url,bio,username,headline,location';
  let r = await builder(full);
  if (r.error) r = await builder('id,full_name,avatar_url,bio');
  return r.data || [];
}

const Sparkle = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 1c.8 5.6 2.9 8.3 8.5 9.5-5.6 1.2-7.7 3.9-8.5 9.5-.8-5.6-2.9-8.3-8.5-9.5C9.1 9.3 11.2 6.6 12 1z" fill="#6d28d9" /><path d="M19 15c.3 2 1 2.8 3 3.2-2 .4-2.7 1.2-3 3.2-.3-2-1-2.8-3-3.2 2-.4 2.7-1.2 3-3.2z" fill="#a78bfa" /></svg>
);
const Bars = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="12" width="5" height="9" rx="2" fill="#a78bfa" /><rect x="10" y="6" width="5" height="15" rx="2" fill="#7c3aed" /><rect x="17" y="2" width="5" height="19" rx="2" fill="#5b21b6" /></svg>
);
const Sliders = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /><path d="M4 12h3M11 12h9" /><circle cx="9" cy="12" r="2.2" /></svg>
);
const Community = () => (
  <svg viewBox="0 0 230 150" className="d-nw-art" aria-hidden="true">
    <defs>
      <linearGradient id="nwb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ddd6fe" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient>
      <linearGradient id="nwo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f0abfc" /><stop offset="1" stopColor="#fdba74" /></linearGradient>
      <radialGradient id="nwg" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#a78bfa" stopOpacity=".55" /><stop offset="1" stopColor="#a78bfa" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="115" cy="70" r="70" fill="url(#nwg)" />
    <ellipse cx="115" cy="88" rx="104" ry="26" fill="none" stroke="url(#nwo)" strokeWidth="2.4" transform="rotate(-8 115 88)" />
    <circle cx="214" cy="66" r="3.4" fill="#fdba74" /><circle cx="20" cy="104" r="3" fill="#f0abfc" /><circle cx="150" cy="22" r="2" fill="#fff" /><circle cx="60" cy="30" r="1.6" fill="#fff" />
    <g fill="url(#nwb)">
      <circle cx="62" cy="64" r="15" /><path d="M32 112c0-20 13-31 30-31s30 11 30 31z" />
      <circle cx="168" cy="64" r="15" /><path d="M138 112c0-20 13-31 30-31s30 11 30 31z" />
      <circle cx="115" cy="48" r="20" fill="#f5f3ff" /><path d="M72 118c0-28 19-44 43-44s43 16 43 44z" fill="#f5f3ff" />
    </g>
  </svg>
);

function Row({ p, conn, tab, onChanged, go }) {
  const r = conn.rel(p.id);
  const after = async (promise) => { const ok = await promise; if (ok && onChanged) onChanged(); };
  const name = p.full_name || 'Member';
  const sub = [p.headline, p.location].filter(Boolean).join(' · ');

  return (
    <div className="d-nw-row">
      <button type="button" className="d-avbtn" onClick={() => go && go('member', { id: p.id, from: 'network' })} aria-label="View profile"><Avatar url={p.avatar_url} name={name} /></button>
      <div className="d-nw-main">
        <b>{name}</b>
        <small>{p.username ? `@${p.username}` : 'Connections member'}</small>
        {(sub || p.bio) && <span className="d-nw-sub">{p.location && !p.headline && <MapPin size={11} />} {sub || p.bio}</span>}
      </div>
      <div className="d-nw-act">
        {r.state === 'none' && (
          <button className="d-nw-btn" onClick={() => after(conn.connect(p.id))}><UserPlus size={15} /> Connect</button>
        )}
        {r.state === 'sent' && (
          <button className="d-nw-btn ghost" onClick={() => after(conn.remove(r.id))} title="Cancel request"><Clock size={15} /> Requested</button>
        )}
        {r.state === 'received' && (
          <>
            <button className="d-nw-btn" onClick={() => after(conn.accept(r.id))}><Check size={15} /> Accept</button>
            <button className="d-icon" onClick={() => after(conn.remove(r.id))} aria-label="Decline"><X size={16} /></button>
          </>
        )}
        {r.state === 'connected' && (
          <>
            <span className="d-nw-btn ghost static"><UserCheck size={15} /> Connected</span>
            {tab === 'mine' && (
              <button
                className="d-icon"
                aria-label="Remove connection"
                onClick={() => window.confirm(`Remove ${name} from your connections?`) && after(conn.remove(r.id))}
              ><X size={16} /></button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function NetworkView({ user, go, online, intent, onChanged }) {
  const conn = useConnections(user.id);
  const [tab, setTab] = useState(intent && ['discover', 'requests', 'mine', 'sent'].includes(intent.tab) ? intent.tab : 'discover');
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState({});
  const [discover, setDiscover] = useState([]);
  const [biz, setBiz] = useState({});
  const [total, setTotal] = useState(null);
  const [loadingD, setLoadingD] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [hidden, setHidden] = useState(new Set());
  const [menu, setMenu] = useState(null);
  const [days, setDays] = useState(30);
  const [ins, setIns] = useState(null);

  const groups = useMemo(() => {
    const g = { requests: [], mine: [], sent: [] };
    conn.rows.forEach((r) => {
      const other = r.requester_id === user.id ? r.addressee_id : r.requester_id;
      if (r.status === 'accepted') g.mine.push(other);
      else if (r.requester_id === user.id) g.sent.push(other);
      else g.requests.push(other);
    });
    return g;
  }, [conn.rows, user.id]);

  const idKey = [...groups.requests, ...groups.mine, ...groups.sent].sort().join(',');
  useEffect(() => {
    if (!idKey) { setPeople({}); return; }
    fetchProfiles((cols) => supabase.from('profiles').select(cols).in('id', idKey.split(','))).then((data) => {
      const m = {};
      data.forEach((p) => { m[p.id] = p; });
      setPeople(m);
    });
  }, [idKey]);

  useEffect(() => {
    let off = false;
    (async () => {
      const d = await fetchProfiles((cols) =>
        supabase.from('profiles').select(cols).not('full_name', 'is', null).neq('id', user.id).order('created_at', { ascending: false }).limit(200));
      if (off) return;
      setDiscover(d);
      setLoadingD(false);
      if (d.length) {
        const r = await supabase.from('businesses').select('owner_id,verified,category:categories(name)').in('owner_id', d.map((x) => x.id)).limit(400);
        if (!off && !r.error) {
          const m = {};
          (r.data || []).forEach((b) => {
            const e = (m[b.owner_id] = m[b.owner_id] || { verified: false, cats: [] });
            if (b.verified) e.verified = true;
            if (b.category?.name && !e.cats.includes(b.category.name)) e.cats.push(b.category.name);
          });
          setBiz(m);
        }
      }
    })();
    supabase.from('profiles').select('id', { count: 'exact', head: true }).not('full_name', 'is', null)
      .then((r) => { if (!off && !r.error) setTotal(r.count); }, () => {});
    return () => { off = true; };
  }, [user.id]);

  // insights for the chosen period, compared with the period before it
  useEffect(() => {
    let off = false;
    (async () => {
      const day = 86400000;
      const since = new Date(Date.now() - days * day).toISOString();
      const prev = new Date(Date.now() - 2 * days * day).toISOString();
      const cnt = async (from, to) => {
        let q = supabase.from('profiles').select('id', { count: 'exact', head: true }).not('full_name', 'is', null).gte('created_at', from);
        if (to) q = q.lt('created_at', to);
        const r = await q;
        return r.error ? 0 : r.count || 0;
      };
      const [m1, m0] = await Promise.all([cnt(since), cnt(prev, since)]);
      const c1 = conn.rows.filter((r) => r.status === 'accepted' && r.created_at >= since).length;
      const c0 = conn.rows.filter((r) => r.status === 'accepted' && r.created_at >= prev && r.created_at < since).length;
      const pr = await supabase.from('posts').select('like_count,comment_count,created_at').eq('author_id', user.id).gte('created_at', prev).limit(500);
      const rows = pr.error ? [] : pr.data || [];
      const e1 = rows.filter((r) => r.created_at >= since).reduce((s, r) => s + (r.like_count || 0) + (r.comment_count || 0), 0);
      const e0 = rows.filter((r) => r.created_at < since).reduce((s, r) => s + (r.like_count || 0) + (r.comment_count || 0), 0);
      if (!off) setIns({ m1, m0, c1, c0, e1, e0, posts: rows.filter((r) => r.created_at >= since).length });
    })();
    return () => { off = true; };
  }, [days, conn.rows, user.id]);

  const delta = (now, before) => (before > 0 ? `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}%` : `+${now}`);

  const match = (p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [p.full_name, p.username, p.bio, p.headline, p.location].some((v) => v && String(v).toLowerCase().includes(q));
  };

  const suggestions = discover
    .filter((p) => conn.rel(p.id).state === 'none' && !hidden.has(p.id))
    .filter((p) => !onlyVerified || biz[p.id]?.verified)
    .filter(match);

  let list = [];
  if (tab !== 'discover') list = groups[tab].map((id) => people[id] || { id, full_name: 'Member' }).filter(match);
  else if (query.trim() || showAll) list = discover.filter((p) => conn.rel(p.id).state !== 'connected').filter((p) => !onlyVerified || biz[p.id]?.verified).filter(match);

  const TABS = [
    ['discover', 'Discover', Compass, 0],
    ['requests', 'Requests', Handshake, groups.requests.length],
    ['mine', 'Connected', Users, 0],
    ['sent', 'Sent', Send, 0],
  ];
  const empty = {
    mine: 'You have no connections yet. Open Discover to find people.',
    requests: 'No pending requests.',
    sent: 'You have no pending sent requests.',
  }[tab];
  const shownTotal = total ?? discover.length + 1;
  const pad = (n) => String(n).padStart(2, '0');

  const chipsFor = (p) => {
    const cats = biz[p.id]?.cats || [];
    if (cats.length) return cats.slice(0, 2);
    return (p.headline || '').split(/[·,|•]/).map((x) => x.trim()).filter(Boolean).slice(1, 3);
  };

  const connectBtn = (p) => {
    const r = conn.rel(p.id);
    const after = async (pr) => { const ok = await pr; if (ok && onChanged) onChanged(); };
    if (r.state === 'none') return <button className="d-nw-cta" onClick={() => after(conn.connect(p.id))}><UserPlus size={16} /> Connect</button>;
    return <span className="d-nw-cta ghost">Requested</span>;
  };

  return (
    <div className="d-nw" onClick={() => menu && setMenu(null)}>
      <header className="d-nw-title">
        <small>CONNECTIONS</small>
        <h1>My <em>Network</em></h1>
        <p>Build relationships. Create opportunities.</p>
      </header>

      <section className="d-nw-hero">
        <div className="d-nw-herotop">
          <div>
            <h2>Your Professional Community</h2>
            <i className="d-nw-bar" />
          </div>
          <Community />
        </div>
        <div className="d-nw-stats">
          <div><Users size={24} /><span><b>{shownTotal}</b>Members</span></div>
          <div><Link2 size={24} /><span><b>{pad(groups.mine.length)}</b>Connected</span></div>
          <div><Mail size={24} /><span><b>{pad(groups.requests.length)}</b>Requests</span></div>
        </div>
      </section>

      <div className="d-nw-tabs">
        {TABS.map(([id, label, Icon, n]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setShowAll(false); }}>
            <Icon size={19} /> {label}{n > 0 && <i>{n}</i>}
          </button>
        ))}
      </div>

      <div className="d-nw-searchrow">
        <label className="d-nw-search">
          <Search size={21} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, skills, businesses…" />
        </label>
        <button className={`d-nw-filter ${onlyVerified ? 'on' : ''}`} onClick={() => setFilterOpen(!filterOpen)} aria-label="Filters"><Sliders /></button>
      </div>
      {filterOpen && (
        <label className="d-nw-filterbox">
          <input type="checkbox" checked={onlyVerified} onChange={(e) => setOnlyVerified(e.target.checked)} />
          Only owners of verified businesses
        </label>
      )}

      {conn.error && <p className="msg error">{conn.error}</p>}

      {tab === 'discover' && !query.trim() && !showAll && (
        <>
          <div className="d-nw-sec">
            <h3><Sparkle /> Recommended for You</h3>
            {suggestions.length > 0 && <button onClick={() => setShowAll(true)}>View All →</button>}
          </div>
          {loadingD && <p className="d-sub">Loading…</p>}
          {!loadingD && suggestions.length === 0 && <div className="d-empty"><Users size={22} /><p>No new people to suggest right now.</p></div>}
          <div className="d-nw-rec">
            {suggestions.slice(0, 12).map((p) => {
              const chips = chipsFor(p);
              return (
                <article className="d-nw-recard" key={p.id}>
                  <button className="d-nw-dots" aria-label="More" onClick={(e) => { e.stopPropagation(); setMenu(menu === p.id ? null : p.id); }}>
                    <span /><span /><span />
                  </button>
                  {menu === p.id && (
                    <div className="d-nw-menu" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => { setHidden(new Set(hidden).add(p.id)); setMenu(null); }}>Not interested</button>
                    </div>
                  )}
                  <span className="d-nw-avwrap" role="button" tabIndex={0} onClick={() => go && go('member', { id: p.id, from: 'network' })}>
                    <Avatar url={p.avatar_url} name={p.full_name || 'Member'} big />
                    {biz[p.id]?.verified && <i className="d-nw-verified"><Check size={12} strokeWidth={3} /></i>}
                    <i className={`d-nw-online ${online && online.has(p.id) ? '' : 'off'}`} aria-label={online && online.has(p.id) ? 'Online' : 'Offline'} />
                  </span>
                  <b>{p.full_name || 'Member'}</b>
                  <span className="d-nw-role">{p.headline || (p.username ? `@${p.username}` : 'Connections member')}</span>
                  <span className="d-nw-loc">{p.location ? <><MapPin size={14} /> {p.location}</> : ' '}</span>
                  <span className="d-nw-tags">{chips.map((c) => <em key={c}>{c}</em>)}</span>
                  {connectBtn(p)}
                </article>
              );
            })}
          </div>

          <section className="d-nw-intent">
            <span className="d-nw-rocket" aria-hidden="true">🚀</span>
            <div>
              <h3>Share Your Intent</h3>
              <p>Let others know what you're looking for…</p>
            </div>
            <button onClick={() => go('profile', { create: true })}>Post Now →</button>
          </section>

          <section className="d-nw-ins">
            <div className="d-nw-inshead">
              <h3><Bars /> Network Insights</h3>
              <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
                <option value={7}>This Week</option>
                <option value={30}>This Month</option>
                <option value={90}>3 Months</option>
              </select>
            </div>
            <div className="d-nw-insgrid">
              <div><Users size={22} /><b>{ins ? delta(ins.m1, ins.m0) : '–'}</b><span>New Members</span></div>
              <div><Link2 size={22} /><b>{ins ? delta(ins.c1, ins.c0) : '–'}</b><span>Connections</span></div>
              <div><Star size={22} /><b>{ins ? delta(ins.e1, ins.e0) : '–'}</b><span>Engagement</span></div>
              <div><Send size={22} /><b>{ins ? ins.posts : '–'}</b><span>Your Posts</span></div>
            </div>
          </section>
        </>
      )}

      {(tab !== 'discover' || query.trim() || showAll) && (
        <>
          {tab === 'discover' && showAll && !query.trim() && (
            <div className="d-nw-sec"><h3><Sparkle /> All people</h3><button onClick={() => setShowAll(false)}>Back</button></div>
          )}
          <div className="d-nw-list">
            {(conn.loading || (tab === 'discover' && loadingD)) && <p className="d-sub">Loading…</p>}
            {!conn.loading && !conn.error && !(tab === 'discover' && loadingD) && list.length === 0 && (
              <div className="d-empty"><Users size={22} /><p>{query ? 'No one matches your search.' : empty || 'No people to show.'}</p></div>
            )}
            {list.map((p) => <Row key={p.id} p={p} conn={conn} tab={tab} onChanged={onChanged} go={go} />)}
          </div>
        </>
      )}
    </div>
  );
}