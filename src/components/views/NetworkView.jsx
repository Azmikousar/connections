import { useEffect, useMemo, useState } from 'react';
import { Users, UserPlus, Search, Check, Clock, X, UserCheck, MapPin, Compass, Handshake } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConnections } from '../People.jsx';
import Avatar from '../Avatar.jsx';

async function fetchProfiles(builder) {
  const full = 'id,full_name,avatar_url,bio,username,headline,location';
  let r = await builder(full);
  if (r.error) r = await builder('id,full_name,avatar_url,bio');
  return r.data || [];
}

function Row({ p, conn, tab, onChanged }) {
  const r = conn.rel(p.id);
  const after = async (promise) => { const ok = await promise; if (ok && onChanged) onChanged(); };
  const name = p.full_name || 'Member';
  const sub = [p.headline, p.location].filter(Boolean).join(' · ');

  return (
    <div className="d-nw-row">
      <Avatar url={p.avatar_url} name={name} />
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

export default function NetworkView({ user, onChanged }) {
  const conn = useConnections(user.id);
  const [tab, setTab] = useState('discover');
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState({});
  const [discover, setDiscover] = useState([]);
  const [total, setTotal] = useState(null);
  const [loadingD, setLoadingD] = useState(true);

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
    fetchProfiles((cols) =>
      supabase.from('profiles').select(cols).not('full_name', 'is', null).neq('id', user.id).order('created_at', { ascending: false }).limit(200)
    ).then((d) => { if (!off) { setDiscover(d); setLoadingD(false); } });
    supabase.from('profiles').select('id', { count: 'exact', head: true }).not('full_name', 'is', null)
      .then((r) => { if (!off && !r.error) setTotal(r.count); }, () => {});
    return () => { off = true; };
  }, [user.id]);

  const match = (p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [p.full_name, p.username, p.bio, p.headline, p.location].some((v) => v && String(v).toLowerCase().includes(q));
  };

  let list;
  if (tab === 'discover') list = discover.filter((p) => conn.rel(p.id).state !== 'connected').filter(match);
  else list = groups[tab].map((id) => people[id] || { id, full_name: 'Member' }).filter(match);

  const TABS = [
    ['discover', 'Discover', Compass, 0],
    ['requests', 'Requests', Handshake, groups.requests.length],
    ['mine', 'Connected', UserCheck, groups.mine.length],
    ['sent', 'Sent', Clock, groups.sent.length],
  ];
  const empty = {
    discover: 'No people to suggest right now.',
    mine: 'You have no connections yet. Open Discover to find people.',
    requests: 'No pending requests.',
    sent: 'You have no pending sent requests.',
  }[tab];
  const shownTotal = total ?? discover.length + 1;

  return (
    <div className="d-nw">
      <section className="d-nw-hero">
        <small>MEMBER DIRECTORY</small>
        <h2>The <em>Network</em></h2>
        <p>{tab === 'discover' ? list.length : shownTotal} of {shownTotal} members</p>
        <div className="d-nw-stats">
          <div><Users size={18} /><span><b>{shownTotal}</b>Total members</span></div>
          <div className="ok"><Check size={18} /><span><b>{groups.mine.length}</b>Connected</span></div>
        </div>
        <div className="d-nw-tabs">
          {TABS.map(([id, label, Icon, n]) => (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              <Icon size={15} /> {label}{n > 0 && <i>{n}</i>}
            </button>
          ))}
        </div>
      </section>

      <label className="d-nw-search">
        <Search size={17} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, skill, company, location" />
      </label>

      {conn.error && <p className="msg error">{conn.error}</p>}

      <div className="d-nw-list">
        {(conn.loading || (tab === 'discover' && loadingD)) && <p className="d-sub">Loading…</p>}
        {!conn.loading && !conn.error && !(tab === 'discover' && loadingD) && list.length === 0 && (
          <div className="d-empty"><Users size={22} /><p>{query ? 'No one matches your search.' : empty}</p></div>
        )}
        {list.map((p) => <Row key={p.id} p={p} conn={conn} tab={tab} onChanged={onChanged} />)}
      </div>
    </div>
  );
}
