import { useEffect, useMemo, useState } from 'react';
import { Users, UserPlus, Search, Check, Clock, X, UserCheck, MapPin } from 'lucide-react';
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
    <div className="d-net-row">
      <Avatar url={p.avatar_url} name={name} />
      <div className="d-net-main">
        <b>{name}</b>
        <small>{p.username ? `@${p.username}` : 'Connections member'}</small>
        {(sub || p.bio) && <span className="d-net-sub">{p.location && !p.headline && <MapPin size={11} />} {sub || p.bio}</span>}
      </div>
      <div className="d-net-act">
        {r.state === 'none' && (
          <button className="d-net-btn" onClick={() => after(conn.connect(p.id))}><UserPlus size={15} /> Connect</button>
        )}
        {r.state === 'sent' && (
          <button className="d-net-btn ghost" onClick={() => after(conn.remove(r.id))} title="Cancel request"><Clock size={15} /> Requested</button>
        )}
        {r.state === 'received' && (
          <>
            <button className="d-net-btn" onClick={() => after(conn.accept(r.id))}><Check size={15} /> Accept</button>
            <button className="d-icon" onClick={() => after(conn.remove(r.id))} aria-label="Decline"><X size={16} /></button>
          </>
        )}
        {r.state === 'connected' && (
          <>
            <span className="d-net-btn ghost static"><UserCheck size={15} /> Connected</span>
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

  const CHIPS = [
    ['discover', 'Discover', 0],
    ['mine', 'My Network', groups.mine.length],
    ['requests', 'Requests', groups.requests.length],
    ['sent', 'Sent', groups.sent.length],
  ];
  const empty = {
    discover: 'No people to suggest right now.',
    mine: 'You have no connections yet. Tap Discover to find people.',
    requests: 'No pending requests.',
    sent: 'You have no pending sent requests.',
  }[tab];

  return (
    <div className="d-net">
      <div className="d-net-card">
        <div className="d-net-headrow"><h2>My Network</h2><span className="d-net-pill">Connections</span></div>
        <div className="d-net-stats">
          <button className="d-net-stat" onClick={() => setTab('mine')}>
            <Users size={22} /><b>{groups.mine.length}</b><span>My Connections</span>
          </button>
          <button className="d-net-stat" onClick={() => setTab('requests')}>
            <UserPlus size={22} /><b>{groups.requests.length}</b><span>New Requests</span>
          </button>
        </div>
      </div>

      <div className="d-net-card">
        <label className="d-net-search">
          <Search size={19} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, businesses, skills…" />
        </label>
        <div className="d-net-chips">
          {CHIPS.map(([id, label, n]) => (
            <button key={id} className={`d-net-chip ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
              {label}{n > 0 && <i>{n}</i>}
            </button>
          ))}
        </div>
      </div>

      {conn.error && <p className="msg error">{conn.error}</p>}

      <h3 className="d-net-h">{tab === 'discover' ? 'Suggested for you' : CHIPS.find((c) => c[0] === tab)[1]}</h3>
      <div className="d-net-list">
        {(conn.loading || (tab === 'discover' && loadingD)) && <p className="d-sub">Loading…</p>}
        {!conn.loading && !conn.error && !(tab === 'discover' && loadingD) && list.length === 0 && (
          <div className="d-empty"><Users size={22} /><p>{query ? 'No one matches your search.' : empty}</p></div>
        )}
        {list.map((p) => <Row key={p.id} p={p} conn={conn} tab={tab} onChanged={onChanged} />)}
      </div>
    </div>
  );
}
