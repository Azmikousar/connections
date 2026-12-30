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

const Spark4 = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="#24104e" aria-hidden="true"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8z" /><path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z" /><path d="M5 15l.7 1.6L7.3 17l-1.6.7L5 19.3l-.7-1.6L2.7 17l1.6-.4z" /></svg>
);

const Compass = () => (
  <svg viewBox="0 0 190 170" className="d-ex-compass" aria-hidden="true">
    <defs>
      <linearGradient id="exr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#C4A2FF" /><stop offset=".5" stopColor="#7C3AED" /><stop offset="1" stopColor="#3B0F8C" /></linearGradient>
      <linearGradient id="exd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5B21B6" /><stop offset="1" stopColor="#2A0A6B" /></linearGradient>
      <radialGradient id="exf" cx="38%" cy="30%" r="80%"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#E3D6FF" /></radialGradient>
      <radialGradient id="exg" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#B794FF" stopOpacity=".6" /><stop offset="1" stopColor="#B794FF" stopOpacity="0" /></radialGradient>
      <linearGradient id="exo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#DDD0FF" stopOpacity="0" /><stop offset=".4" stopColor="#C9B0FF" /><stop offset="1" stopColor="#fff" /></linearGradient>
    </defs>
    <circle cx="110" cy="80" r="74" fill="url(#exg)" />
    <ellipse cx="102" cy="124" rx="62" ry="14" fill="#6D28D9" opacity=".28" />
    <path d="M18 98c20-22 60-34 104-30" fill="none" stroke="url(#exo)" strokeWidth="2.6" strokeLinecap="round" />
    <g transform="rotate(-18 110 80)">
      <circle cx="110" cy="92" r="52" fill="url(#exd)" />
      <circle cx="110" cy="82" r="52" fill="url(#exr)" />
      <circle cx="110" cy="82" r="44" fill="#4C1D95" opacity=".35" />
      <circle cx="110" cy="84" r="40" fill="url(#exf)" />
      <g stroke="#7C3AED" strokeWidth="1.8" strokeLinecap="round" opacity=".6">
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((r) => <line key={r} x1="110" y1="48" x2="110" y2={r % 90 === 0 ? 55 : 52} transform={`rotate(${r} 110 84)`} />)}
      </g>
      <path d="M110 84 134 46 119 90z" fill="#5B1FC9" />
      <path d="M110 84 86 122 101 78z" fill="#B9A0FF" />
      <circle cx="110" cy="84" r="5.5" fill="#fff" stroke="#5B1FC9" strokeWidth="2" />
    </g>
    <path d="M18 98c28 26 86 36 142 4" fill="none" stroke="url(#exo)" strokeWidth="2.6" strokeLinecap="round" opacity=".9" />
    <path d="M36 40l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" fill="#A855F7" /><path d="M78 138l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#8B5CF6" /><circle cx="172" cy="36" r="2.4" fill="#C4A2FF" />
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
  const [showAllRes, setShowAllRes] = useState(false);
  const [menuId, setMenuId] = useState(null);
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
          .select('id,name,about,city,verified,status,logo_url,cover_url,rating_avg,rating_count,category:categories(name)')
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
      {LIVE_TYPES.has(type) && rows.length > 0 && (
        <div className="d-ex-sec d-ex-trend-h">
          <h3><Spark4 /> {type === 'businesses' ? 'Trending Opportunities' : type === 'services' ? 'Popular Services' : 'People to Connect'}</h3>
          {rows.length > 4 && <button onClick={() => setShowAllRes(!showAllRes)}>{showAllRes ? 'Show less' : 'See all'} <ArrowRight size={14} /></button>}
        </div>
      )}
      {err && <p className="msg error d-gap">{err}</p>}
      {type === 'people' && conn.error && <p className="msg error d-gap">{conn.error}</p>}

      {LIVE_TYPES.has(type) && rows.length > 0 && (
        <div className="d-ex-cards">
          {(showAllRes ? rows : rows.slice(0, 4)).map((r) => {
            if (type === 'people') return <PersonCard key={r.id} p={r} conn={conn} go={go} />;
            const biz = type === 'businesses';
            const openIt = () => onOpen(biz ? r.id : r.business.id);
            const share = async () => {
              const url = `${window.location.origin}/?b=${biz ? r.id : r.business.id}`;
              setMenuId(null);
              try { if (navigator.share) await navigator.share({ title: biz ? r.name : r.title, url }); else await navigator.clipboard.writeText(url); } catch { /* cancelled */ }
            };
            const img = biz ? (r.logo_url || r.cover_url) : null;
            const city = biz ? r.city : r.business?.city;
            return (
              <article className="d-ex-card" key={r.id}>
                <span className="d-ex-thumb">{img ? <img src={img} alt="" loading="lazy" /> : biz ? <Building2 size={26} /> : <Wrench size={26} />}</span>
                <div className="d-ex-info">
                  <em>{biz ? r.category?.name || 'Business' : r.category?.name || 'Service'}</em>
                  <h4>{biz ? r.name : r.title}{biz && r.verified && <ShieldCheck size={14} className="d-verified" />}</h4>
                  <small>
                    {city && <><MapPin size={12} /> {city}</>}
                    {biz && r.rating_count > 0 && <>{city && ' · '}<Star size={12} className="d-star-inline" /> {Number(r.rating_avg).toFixed(1)} ({r.rating_count})</>}
                    {!biz && <>{city && ' · '}{r.business?.name} · {priceText(r)}</>}
                    {biz && r.status === 'temporarily_closed' && ' · Temporarily closed'}
                  </small>
                </div>
                <button className="d-ex-dots" aria-label="More" onClick={() => setMenuId(menuId === r.id ? null : r.id)}><span /><span /><span /></button>
                {menuId === r.id && (
                  <div className="d-ex-menu">
                    <button onClick={() => { setMenuId(null); openIt(); }}>View details</button>
                    <button onClick={share}>Share</button>
                  </div>
                )}
                {(biz ? r.about : r.description) && <p className="d-ex-desc">{biz ? r.about : r.description}</p>}
                <button className="d-ex-view" onClick={openIt}>View Details <ArrowRight size={14} /></button>
              </article>
            );
          })}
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