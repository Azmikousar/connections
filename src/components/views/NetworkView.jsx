import { useEffect, useMemo, useState } from 'react';
import { Users, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConnections, PersonCard } from '../People.jsx';

export default function NetworkView({ user, go, onChanged }) {
  const conn = useConnections(user.id);
  const [tab, setTab] = useState('requests');
  const [people, setPeople] = useState({});

  const groups = useMemo(() => {
    const g = { requests: [], connections: [], sent: [] };
    conn.rows.forEach((r) => {
      const other = r.requester_id === user.id ? r.addressee_id : r.requester_id;
      if (r.status === 'accepted') g.connections.push(other);
      else if (r.requester_id === user.id) g.sent.push(other);
      else g.requests.push(other);
    });
    return g;
  }, [conn.rows, user.id]);

  // Load names/photos for everyone I'm linked to
  const idKey = [...groups.requests, ...groups.connections, ...groups.sent].sort().join(',');
  useEffect(() => {
    if (!idKey) { setPeople({}); return; }
    supabase
      .from('profiles')
      .select('id,full_name,avatar_url,bio')
      .in('id', idKey.split(','))
      .then(({ data }) => {
        const m = {};
        (data || []).forEach((p) => { m[p.id] = p; });
        setPeople(m);
      })
      .catch(() => {});
  }, [idKey]);

  const TABS = [
    ['requests', 'Requests', groups.requests.length],
    ['connections', 'Connections', groups.connections.length],
    ['sent', 'Sent', groups.sent.length],
  ];
  const ids = groups[tab];
  const empty = {
    requests: 'No pending requests.',
    connections: 'You have no connections yet. Find people and connect.',
    sent: 'You have no pending sent requests.',
  }[tab];

  return (
    <div>
      <h2 className="d-title">Network</h2>
      <p className="d-sub">Grow your professional and personal network.</p>

      <button className="btn btn-primary d-cta left" onClick={() => go('explore', { type: 'people' })}>
        <Search size={18} /> Find people
      </button>

      <div className="d-tabsbar" role="tablist">
        {TABS.map(([id, label, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
            {label}{n > 0 && <i className="d-count">{n}</i>}
          </button>
        ))}
      </div>

      {conn.error && <p className="msg error">{conn.error}</p>}

      <div className="d-list tight">
        {conn.loading && <p className="d-sub">Loading…</p>}
        {!conn.loading && !conn.error && ids.length === 0 && (
          <div className="d-empty"><Users size={22} /><p>{empty}</p></div>
        )}
        {ids.map((id) => (
          <PersonCard
            key={id}
            p={people[id] || { id, full_name: 'Member' }}
            conn={conn}
            onChanged={onChanged}
            showRemove={tab === 'connections'}
          />
        ))}
      </div>
    </div>
  );
}
