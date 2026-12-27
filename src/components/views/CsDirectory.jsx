import { useEffect, useMemo, useState } from 'react';
import { Search, MapPin, Briefcase, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Avatar from '../Avatar';
import { Stars } from './CsReviews';
import { fail } from '../../lib/cs';

/* Client side: listing of approved professionals */
export default function CsDirectory({ cats, onBook }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(null);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    supabase.rpc('cs_pro_directory').then(({ data, error }) => {
      if (error) setErr(fail(error)); else setRows(data || []);
    });
  }, []);
  const catName = (id) => cats.find((c) => c.id === id)?.name;
  const list = useMemo(() => (rows || []).filter((p) => {
    if (cat && !(p.category_ids || []).includes(cat)) return false;
    const t = q.trim().toLowerCase();
    return !t || p.full_name.toLowerCase().includes(t) || (p.city || '').toLowerCase().includes(t) || (p.category_ids || []).some((id) => (catName(id) || '').toLowerCase().includes(t));
  }), [rows, q, cat, cats]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="hs-page">
      <label className="hs-search"><Search size={19} /><input placeholder="Search professionals, skills or city" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="cs-pick scroll">
        <button type="button" className={!cat ? 'on' : ''} onClick={() => setCat(null)}>All</button>
        {cats.filter((c) => c.active).map((c) => <button type="button" key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(cat === c.id ? null : c.id)}>{c.name}</button>)}
      </div>
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && list.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>No professionals found yet.</p></div>}
      <div className="hs-list">
        {list.map((p) => (
          <article className="cs-prorow" key={p.id}>
            <button className="cs-prorow-top" onClick={() => setOpen(open === p.id ? null : p.id)}>
              <Avatar url={p.avatar_url} name={p.full_name} />
              <div>
                <b>{p.full_name}</b>
                <small><MapPin size={12} /> {p.city} · {p.experience_years} yr{p.experience_years === 1 ? '' : 's'} experience</small>
                <small>{p.rating_count > 0 ? <><Stars value={p.rating_avg} size={12} /> {p.rating_avg} ({p.rating_count})</> : 'New professional'} · {p.jobs_done} {p.jobs_done === 1 ? 'job' : 'jobs'} done</small>
              </div>
            </button>
            <div className="cs-chips">{(p.category_ids || []).map(catName).filter(Boolean).slice(0, open === p.id ? 20 : 3).map((n) => <span key={n}>{n}</span>)}</div>
            {open === p.id && (
              <>
                {p.about && <p className="cs-prorow-about">{p.about}</p>}
                <button className="cs-prorow-book" onClick={() => onBook((p.category_ids || [])[0])}>Book a service <ArrowRight size={14} /></button>
              </>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}