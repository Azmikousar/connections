import { useEffect, useState } from 'react';
import { Search, ShieldCheck, MapPin, Star, Plus, Building2, Wrench } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCategories, priceText, dbError } from '../../lib/db';
import { DISCOVER_TYPES } from '../../data/nav';
import { useConnections, PersonCard } from '../People.jsx';

const LIVE_TYPES = new Set(['businesses', 'services', 'people']);

export default function ExploreView({ user, onAction, onOpen, initialType = 'businesses', initialQuery = '' }) {
  const cats = useCategories();
  const conn = useConnections(user.id);
  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState(initialType);
  const [categoryId, setCategoryId] = useState('');
  const [verified, setVerified] = useState(false);
  const [top, setTop] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const typeLabel = DISCOVER_TYPES.find((t) => t.id === type)?.label.toLowerCase();
  const catName = cats.find((c) => c.id === categoryId)?.name;

  useEffect(() => {
    if (!LIVE_TYPES.has(type)) {
      setRows([]);
      setErr('');
      return undefined;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      const s = query.trim().replace(/[%,()]/g, ' ');
      let q;
      if (type === 'businesses') {
        q = supabase
          .from('businesses')
          .select('id,name,about,city,verified,status,logo_url,rating_avg,rating_count,category:categories(name)')
          .neq('status', 'permanently_closed')
          .limit(40);
        q = top
          ? q.gt('rating_count', 0).order('rating_avg', { ascending: false }).order('rating_count', { ascending: false })
          : q.order('created_at', { ascending: false });
        if (s) q = q.or(`name.ilike.%${s}%,about.ilike.%${s}%,city.ilike.%${s}%`);
        if (verified) q = q.eq('verified', true);
      } else if (type === 'people') {
        q = supabase
          .from('profiles')
          .select('id,full_name,avatar_url,bio')
          .not('full_name', 'is', null)
          .neq('id', user.id)
          .order('created_at', { ascending: false })
          .limit(40);
        if (s) q = q.or(`full_name.ilike.%${s}%,bio.ilike.%${s}%`);
      } else {
        q = supabase
          .from('services')
          .select('id,title,description,pricing_type,price,mode,category:categories(name),business:businesses!inner(id,name,city,verified)')
          .eq('active', true)
          .order('created_at', { ascending: false })
          .limit(40);
        if (s) q = q.or(`title.ilike.%${s}%,description.ilike.%${s}%`);
        if (verified) q = q.eq('business.verified', true);
      }
      if (categoryId && type !== 'people') q = q.eq('category_id', categoryId);
      const { data, error } = await q;
      if (cancelled) return;
      setLoading(false);
      if (error) {
        setErr(dbError(error));
        setRows([]);
      } else {
        setErr('');
        setRows(data || []);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, type, categoryId, verified, top, user.id]);

  return (
    <div className="d-explore">
      <h2 className="d-title">Explore</h2>
      <p className="d-sub">Discover people, businesses, products, services and opportunities.</p>

      <label className="d-search">
        <Search size={18} />
        <input placeholder="Search by keyword or city…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>

      <div className="d-types">
        {DISCOVER_TYPES.map(({ id, label, icon: Icon }) => (
          <button key={id} className={`d-type ${type === id ? 'on' : ''}`} onClick={() => setType(id)}>
            <Icon size={20} />
            {label}
          </button>
        ))}
      </div>

      <h3 className="d-h">Categories</h3>
      <div className="d-chips">
        {cats.map((c) => (
          <button key={c.id} className={`d-chip ${categoryId === c.id ? 'on' : ''}`} onClick={() => setCategoryId(categoryId === c.id ? '' : c.id)}>
            {c.name}
          </button>
        ))}
      </div>

      <div className="d-filters">
        <button className={`d-chip ${verified ? 'on' : ''}`} onClick={() => setVerified(!verified)}>
          <ShieldCheck size={15} /> Verified
        </button>
        <button className="d-chip" disabled title="Coming soon"><MapPin size={15} /> Nearby · soon</button>
        {type === 'businesses' && (
          <button className={`d-chip ${top ? 'on' : ''}`} onClick={() => setTop(!top)}><Star size={15} /> Top rated</button>
        )}
      </div>

      {err && <p className="msg error d-gap">{err}</p>}
      {type === 'people' && conn.error && <p className="msg error d-gap">{conn.error}</p>}

      {LIVE_TYPES.has(type) && rows.length > 0 && (
        <div className="d-list">
          {rows.map((r) =>
            type === 'people' ? (
              <PersonCard key={r.id} p={r} conn={conn} />
            ) : type === 'businesses' ? (
              <div className="d-card click" key={r.id} role="button" tabIndex={0} onClick={() => onOpen(r.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r.id)}>
                <span className="d-card-ico">{r.logo_url ? <img src={r.logo_url} alt="" /> : <Building2 size={22} />}</span>
                <div className="d-card-main">
                  <b>{r.name} {r.verified && <ShieldCheck size={16} className="d-verified" />}</b>
                  <small>{r.category?.name || 'Uncategorised'}{r.city && <> · <MapPin size={12} /> {r.city}</>}{r.status === 'temporarily_closed' && ' · Temporarily closed'}{r.rating_count > 0 && <> · <Star size={12} className="d-star-inline" /> {Number(r.rating_avg).toFixed(1)} ({r.rating_count})</>}</small>
                  {r.about && <p>{r.about}</p>}
                </div>
              </div>
            ) : (
              <div className="d-card click" key={r.id} role="button" tabIndex={0} onClick={() => onOpen(r.business.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r.business.id)}>
                <span className="d-card-ico"><Wrench size={22} /></span>
                <div className="d-card-main">
                  <b>{r.title}</b>
                  <small>{r.business?.name}{r.business?.city && <> · <MapPin size={12} /> {r.business.city}</>} · {priceText(r)}</small>
                  {r.description && <p>{r.description}</p>}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {!err && rows.length === 0 && (
        <div className="d-results">
          {loading ? (
            <p>Searching…</p>
          ) : LIVE_TYPES.has(type) ? (
            <>
              <p>No {typeLabel}{catName ? ` in ${catName}` : ''}{query ? ` matching “${query}”` : ''} yet.</p>
              <small>{type === 'people' ? 'People appear here as they join and add their name.' : 'Listings appear here as people add them. Be one of the first.'}</small>
              {type !== 'people' && (
                <button className="btn btn-primary d-cta" onClick={() => onAction({ id: 'business', label: 'Create business', phase: 1 })}>
                  <Plus size={18} /> List your business
                </button>
              )}
            </>
          ) : (
            <>
              <p>{DISCOVER_TYPES.find((t) => t.id === type)?.label} discovery is coming soon.</p>
              <small>Businesses and services are available now.</small>
            </>
          )}
        </div>
      )}
    </div>
  );
}
