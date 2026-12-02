import { useEffect, useState } from 'react';
import { Search, ShieldCheck, MapPin, Star, Plus, Building2, Wrench, Users, ShoppingBag, Sparkles, Briefcase, CalendarDays, GraduationCap, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCategories, priceText, dbError } from '../../lib/db';
import { useConnections, PersonCard } from '../People.jsx';

const LIVE_TYPES = new Set(['businesses', 'services', 'people']);

const GRID = [
  { id: 'people', label: 'People', icon: Users, type: 'people' },
  { id: 'businesses', label: 'Businesses', icon: Building2, type: 'businesses' },
  { id: 'products', label: 'Products', icon: ShoppingBag, to: 'marketplace' },
  { id: 'services', label: 'Services', icon: Wrench, type: 'services' },
  { id: 'freelancers', label: 'Freelancers', icon: Sparkles, type: 'services' },
  { id: 'jobs', label: 'Jobs', icon: Briefcase, to: 'jobs' },
  { id: 'events', label: 'Events', icon: CalendarDays, to: 'events' },
  { id: 'courses', label: 'Courses', icon: GraduationCap, to: 'learning' },
];

const EMOJI = [
  ['agri', '🚜'], ['auto', '🚗'], ['beauty', '💄'], ['business', '💼'], ['creat', '🎨'], ['educ', '🎓'], ['event', '📅'],
  ['financ', '📈'], ['health', '❤️'], ['home', '🏠'], ['logist', '🚚'], ['tech', '💻'], ['food', '🍽️'], ['retail', '🛍️'],
  ['real', '🏢'], ['travel', '✈️'], ['fashion', '👗'], ['construct', '🏗️'], ['legal', '⚖️'], ['market', '📣'], ['consult', '🧠'],
];
const emojiFor = (name = '') => (EMOJI.find(([k]) => name.toLowerCase().includes(k)) || [0, '🏷️'])[1];

const Compass = () => (
  <svg viewBox="0 0 160 140" className="d-ex-compass" aria-hidden="true">
    <defs>
      <linearGradient id="exr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#B58CFF" /><stop offset="1" stopColor="#4A16B0" /></linearGradient>
      <radialGradient id="exf" cx="40%" cy="35%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#DCCBFF" /></radialGradient>
      <radialGradient id="exg" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#B794FF" stopOpacity=".55" /><stop offset="1" stopColor="#B794FF" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="92" cy="68" r="64" fill="url(#exg)" />
    <ellipse cx="62" cy="84" rx="58" ry="20" fill="none" stroke="#C7A9FF" strokeWidth="2" transform="rotate(-18 62 84)" />
    <circle cx="96" cy="68" r="50" fill="url(#exr)" /><circle cx="96" cy="68" r="42" fill="url(#exf)" />
    <g stroke="#6D2DD9" strokeWidth="1.4" opacity=".5">{[0, 45, 90, 135].map((r) => <line key={r} x1="96" y1="30" x2="96" y2="36" transform={`rotate(${r} 96 68)`} />)}</g>
    <path d="M96 68 120 38 108 76z" fill="#5B1FC9" /><path d="M96 68 72 98 84 60z" fill="#A98BFA" /><circle cx="96" cy="68" r="4" fill="#fff" stroke="#5B1FC9" strokeWidth="1.5" />
    <path d="M30 36l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#A855F7" /><path d="M64 108l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#8B5CF6" />
  </svg>
);
const Crowd = () => (
  <svg viewBox="0 0 120 90" className="d-ex-crowd" aria-hidden="true">
    <defs><linearGradient id="exc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4EEFF" /><stop offset="1" stopColor="#A98BFA" /></linearGradient></defs>
    <g fill="#B79BFF"><circle cx="24" cy="30" r="10" /><path d="M6 72c0-16 8-24 18-24s18 8 18 24z" /><circle cx="96" cy="30" r="10" /><path d="M78 72c0-16 8-24 18-24s18 8 18 24z" /></g>
    <circle cx="60" cy="26" r="13" fill="url(#exc)" /><path d="M36 76c0-20 10-30 24-30s24 10 24 30z" fill="url(#exc)" />
    <circle cx="86" cy="70" r="13" fill="#8B35F2" stroke="#fff" strokeWidth="2.5" /><path d="M86 63v14M79 70h14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);
const Sliders = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M4 12h3M11 12h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /><circle cx="9" cy="12" r="2.2" /></svg>
);
const Sparkle = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 1c.8 5.6 2.9 8.3 8.5 9.5-5.6 1.2-7.7 3.9-8.5 9.5-.8-5.6-2.9-8.3-8.5-9.5C9.1 9.3 11.2 6.6 12 1z" fill="#7024DC" /><path d="M19 15c.3 2 1 2.8 3 3.2-2 .4-2.7 1.2-3 3.2-.3-2-1-2.8-3-3.2 2-.4 2.7-1.2 3-3.2z" fill="#A98BFA" /></svg>
);

export default function ExploreView({ user, onAction, onOpen, go, initialType = 'businesses', initialQuery = '' }) {
  const cats = useCategories();
  const conn = useConnections(user.id);
  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState(initialType);
  const [sel, setSel] = useState(initialType === 'services' ? 'services' : initialType === 'businesses' ? 'businesses' : 'people');
  const [filterOpen, setFilterOpen] = useState(false);
  const [allCats, setAllCats] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [verified, setVerified] = useState(false);
  const [top, setTop] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const typeLabel = { businesses: 'businesses', services: 'services', people: 'people' }[type] || type;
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

  const pick = (g) => {
    if (g.to) return go ? go(g.to) : onAction({ id: g.to, label: g.label, to: g.to });
    setSel(g.id);
    setType(g.type);
  };
  const shownCats = allCats ? cats : cats.slice(0, 11);

  return (
    <div className="d-ex">
      <section className="d-ex-hero">
        <div>
          <h1>Explore</h1>
          <p>Discover people, businesses, products, services and more.</p>
        </div>
        <Compass />
      </section>

      <div className="d-ex-searchrow">
        <label className="d-ex-search">
          <Search size={17} />
          <input placeholder="Search by keyword or city…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className={`d-ex-filter ${filterOpen || verified || top ? 'on' : ''}`} onClick={() => setFilterOpen(!filterOpen)} aria-label="Filters"><Sliders /></button>
      </div>
      {filterOpen && (
        <div className="d-ex-filterbox">
          <button className={`d-ex-pill ${verified ? 'sel' : ''}`} onClick={() => setVerified(!verified)}><ShieldCheck size={14} /> Verified</button>
          {type === 'businesses' && <button className={`d-ex-pill ${top ? 'sel' : ''}`} onClick={() => setTop(!top)}><Star size={14} /> Top rated</button>}
          <button className="d-ex-pill" disabled title="Coming soon"><MapPin size={14} /> Nearby · soon</button>
        </div>
      )}

      <div className="d-ex-grid">
        {GRID.map((g) => (
          <button key={g.id} className={sel === g.id ? 'on' : ''} onClick={() => pick(g)}>
            <g.icon size={22} />
            <span>{g.label}</span>
            {sel === g.id && <i />}
          </button>
        ))}
      </div>

      {cats.length > 0 && (
        <>
          <div className="d-ex-sec">
            <h3><Sparkle /> Popular Categories</h3>
            {cats.length > 11 && <button onClick={() => setAllCats(!allCats)}>{allCats ? 'Show less' : 'View All'} <ArrowRight size={14} /></button>}
          </div>
          <div className="d-ex-pills">
            {shownCats.map((c) => (
              <button key={c.id} className={`d-ex-cat ${categoryId === c.id ? 'sel' : ''}`} onClick={() => { setCategoryId(categoryId === c.id ? '' : c.id); if (type === 'people') { setType('businesses'); setSel('businesses'); } }}>
                <em>{emojiFor(c.name)}</em>{c.name}
              </button>
            ))}
          </div>
        </>
      )}

      <section className="d-ex-banner">
        <Crowd />
        <div>
          <h3>Grow Your Network</h3>
          <p>Connect with like-minded people and explore new opportunities.</p>
        </div>
        <button onClick={() => (go ? go('network') : onAction({ id: 'network', label: 'Network', to: 'network' }))}>Join Now <ArrowRight size={14} /></button>
      </section>

      <div className="d-ex-results">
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
              <p>{typeLabel} discovery is coming soon.</p>
              <small>Businesses and services are available now.</small>
            </>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
