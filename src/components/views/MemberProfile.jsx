import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, MessageCircle, UserPlus, UserCheck, Clock, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConnections } from '../People.jsx';
import Avatar from '../Avatar.jsx';

/* Another member's profile (opened by tapping an avatar) */
export default function MemberProfile({ id, user, from, go, onChat }) {
  const conn = useConnections(user.id);
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  const [since, setSince] = useState(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) return setErr(error.message);
      if (!data) return setErr('This profile is not available.');
      setP(data);
      setSince(data.created_at || null);
    })();
  }, [id]);

  const r = conn.rel(id);
  const mine = id === user.id;
  const name = (p && p.full_name) || 'Member';

  return (
    <div className="hs-page mp">
      <button className="hs-back" onClick={() => go(from || 'network')}><ArrowLeft size={16} /> Back</button>
      {err && <p className="msg error">{err}</p>}
      {!p && !err && <p className="d-sub">Loading…</p>}
      {p && (
        <>
          <section className="mp-head">
            <Avatar url={p.avatar_url} name={name} big />
            <h2>{name}</h2>
            {p.username && <small>@{p.username}</small>}
            {p.headline && <p className="mp-role">{p.headline}</p>}
            {p.location && <small className="mp-loc"><MapPin size={13} /> {p.location}</small>}
            {since && <small>Member since {new Date(since).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</small>}
            {!mine && (
              <div className="mp-acts">
                {r.state === 'none' && <button className="mp-b solid" onClick={() => conn.connect(id)}><UserPlus size={15} /> Connect</button>}
                {r.state === 'sent' && <button className="mp-b" onClick={() => conn.remove(r.id)}><Clock size={15} /> Requested</button>}
                {r.state === 'received' && <button className="mp-b solid" onClick={() => conn.accept(r.id)}><Check size={15} /> Accept</button>}
                {r.state === 'connected' && <span className="mp-b ok"><UserCheck size={15} /> Connected</span>}
                {r.state === 'connected' && onChat && <button className="mp-b solid" onClick={() => onChat(id)}><MessageCircle size={15} /> Message</button>}
              </div>
            )}
            {mine && <button className="mp-b solid" onClick={() => go('profile')}>Edit my profile</button>}
          </section>
          {p.bio && <section className="mp-card"><h3>About</h3><p>{p.bio}</p></section>}
          {p.category && <section className="mp-card"><h3>Category</h3><p>{p.category}</p></section>}
        </>
      )}
    </div>
  );
}