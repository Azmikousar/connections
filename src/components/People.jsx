import { useCallback, useEffect, useState } from 'react';
import { UserPlus, Clock, UserCheck, X, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar.jsx';

// All of my connection records + helpers to act on them
export function useConnections(userId) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data, error: e } = await supabase.from('connections').select('*');
    setLoading(false);
    if (e) {
      setError(/does not exist|schema cache|relation/i.test(e.message)
        ? 'Network is not set up yet. Run supabase/phase4_network.sql in the Supabase SQL Editor.'
        : e.message);
      setRows([]);
      return;
    }
    setError('');
    setRows(data || []);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // none | sent | received | connected  (+ the record id)
  const rel = useCallback((otherId) => {
    const r = rows.find((x) => x.requester_id === otherId || x.addressee_id === otherId);
    if (!r) return { state: 'none' };
    if (r.status === 'accepted') return { state: 'connected', id: r.id };
    return { state: r.requester_id === userId ? 'sent' : 'received', id: r.id };
  }, [rows, userId]);

  const run = async (builder) => {
    const { error: e } = await builder;
    if (e) setError(e.message);
    await reload();
    return !e;
  };

  return {
    rows, error, loading, reload, rel,
    connect: (otherId) => run(supabase.from('connections').insert({ requester_id: userId, addressee_id: otherId })),
    accept: (id) => run(supabase.from('connections').update({ status: 'accepted' }).eq('id', id)),
    remove: (id) => run(supabase.from('connections').delete().eq('id', id)),
  };
}

export function PersonCard({ p, conn, onChanged, showRemove = false, go }) {
  const r = conn.rel(p.id);
  const after = async (promise) => {
    const ok = await promise;
    if (ok && onChanged) onChanged();
  };

  return (
    <div className="d-card person">
      <button type="button" className="d-avbtn" onClick={() => go && go('member', { id: p.id, from: 'explore' })} aria-label="View profile"><Avatar url={p.avatar_url} name={p.full_name || 'Member'} /></button>
      <div className="d-card-main">
        <b>{p.full_name || 'Member'}</b>
        {p.bio ? <p className="d-bio">{p.bio}</p> : <small>Connections member</small>}
      </div>
      <div className="d-card-actions">
        {r.state === 'none' && (
          <button className="btn btn-primary d-small solid" onClick={() => after(conn.connect(p.id))}>
            <UserPlus size={16} /> Connect
          </button>
        )}
        {r.state === 'sent' && (
          <button className="btn btn-outline d-small" onClick={() => after(conn.remove(r.id))} title="Cancel request">
            <Clock size={16} /> Requested
          </button>
        )}
        {r.state === 'received' && (
          <>
            <button className="btn btn-primary d-small solid" onClick={() => after(conn.accept(r.id))}>
              <Check size={16} /> Accept
            </button>
            <button className="d-icon" onClick={() => after(conn.remove(r.id))} aria-label="Decline"><X size={16} /></button>
          </>
        )}
        {r.state === 'connected' && (
          <>
            <span className="d-badge ok"><UserCheck size={14} /> Connected</span>
            {showRemove && (
              <button
                className="d-icon"
                aria-label="Remove connection"
                onClick={() => window.confirm(`Remove ${p.full_name || 'this person'} from your connections?`) && after(conn.remove(r.id))}
              >
                <X size={16} />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}