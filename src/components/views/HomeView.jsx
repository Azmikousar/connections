import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Sparkles, Users, Briefcase, CalendarDays, Link2, Bell, Send, Handshake, Search, Zap, Crown, Gift, Building2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConnections, PersonCard } from '../People.jsx';

const ago = (iso) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
};

const Sliders = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M4 12h3M11 12h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /><circle cx="9" cy="12" r="2.2" /></svg>
);
const Sparkle = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 1c.8 5.6 2.9 8.3 8.5 9.5-5.6 1.2-7.7 3.9-8.5 9.5-.8-5.6-2.9-8.3-8.5-9.5C9.1 9.3 11.2 6.6 12 1z" fill="#701FE0" /><path d="M19 15c.3 2 1 2.8 3 3.2-2 .4-2.7 1.2-3 3.2-.3-2-1-2.8-3-3.2 2-.4 2.7-1.2 3-3.2z" fill="#A98BFA" /></svg>
);

/* glossy 3D-style network illustration */
const HeroArt = () => (
  <svg viewBox="0 0 240 170" className="d-hm-art" aria-hidden="true">
    <defs>
      <linearGradient id="hmb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B38CFF" /><stop offset="1" stopColor="#5B1FC9" /></linearGradient>
      <radialGradient id="hmc" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#E5D8FF" /><stop offset="1" stopColor="#8B55F0" /></radialGradient>
      <radialGradient id="hmg" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#B794FF" stopOpacity=".6" /><stop offset="1" stopColor="#B794FF" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="125" cy="88" r="84" fill="url(#hmg)" />
    <ellipse cx="125" cy="108" rx="105" ry="30" fill="none" stroke="#fff" strokeWidth="2.4" opacity=".9" transform="rotate(-10 125 108)" />
    <ellipse cx="125" cy="118" rx="64" ry="16" fill="#6D2DD9" opacity=".55" />
    <g stroke="#fff" strokeOpacity=".55" strokeWidth="1.6"><path d="M125 82 62 48M125 82 196 40M125 82 214 96M125 82 52 112M125 82 168 140" /></g>
    {[[62, 48], [196, 40], [214, 96], [52, 112], [168, 140]].map(([x, y]) => (
      <g key={`${x}-${y}`}><circle cx={x} cy={y - 7} r="9" fill="url(#hmb)" /><path d={`M${x - 14} ${y + 14}c0-12 6-18 14-18s14 6 14 18z`} fill="url(#hmb)" /></g>
    ))}
    <circle cx="125" cy="82" r="34" fill="url(#hmc)" stroke="#fff" strokeWidth="3" />
    <circle cx="125" cy="74" r="11" fill="#fff" /><path d="M104 102c0-14 9-21 21-21s21 7 21 21z" fill="#fff" />
    <circle cx="30" cy="34" r="2.4" fill="#fff" /><circle cx="226" cy="64" r="2" fill="#fff" /><circle cx="90" cy="14" r="1.8" fill="#fff" />
  </svg>
);
const CrownArt = () => (
  <svg viewBox="0 0 130 100" className="d-hm-crown" aria-hidden="true">
    <defs>
      <linearGradient id="hcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFE9A0" /><stop offset=".55" stopColor="#F6B93B" /><stop offset="1" stopColor="#C98A12" /></linearGradient>
    </defs>
    <ellipse cx="65" cy="80" rx="58" ry="12" fill="none" stroke="#FFD56B" strokeWidth="3" transform="rotate(-8 65 80)" opacity=".9" />
    <path d="M18 74 8 28l30 24 27-38 27 38 30-24-10 46z" fill="url(#hcg)" stroke="#FFF1B8" strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="8" cy="28" r="5" fill="#FFE9A0" /><circle cx="65" cy="12" r="5.5" fill="#FFE9A0" /><circle cx="122" cy="28" r="5" fill="#FFE9A0" />
    <rect x="20" y="70" width="90" height="9" rx="4" fill="#E2A21F" />
  </svg>
);

function Skel({ n = 2 }) {
  return <div className="d-hm-skels">{Array.from({ length: n }).map((_, i) => <i key={i} />)}</div>;
}

function Suggested({ user, go }) {
  const conn = useConnections(user.id);
  const [people, setPeople] = useState(null);
  useEffect(() => {
    supabase.from('profiles').select('id,full_name,avatar_url,bio').not('full_name', 'is', null).neq('id', user.id)
      .order('created_at', { ascending: false }).limit(12)
      .then(({ data }) => setPeople(data || []), () => setPeople([]));
  }, [user.id]);
  if (!people) return <Skel />;
  const list = people.filter((p) => conn.rel(p.id).state === 'none').slice(0, 3);
  if (!list.length) return null;
  return <div className="d-list tight">{list.map((p) => <PersonCard key={p.id} p={p} conn={conn} go={go} />)}</div>;
}

export default function HomeView({ user, requests = 0, name, completion, go }) {
  const conn = useConnections(user.id);
  const [q, setQ] = useState('');
  const [members, setMembers] = useState(null);
  const [plan, setPlan] = useState('free');
  const [trend, setTrend] = useState(null);
  const [slide, setSlide] = useState(0);

  const counts = useMemo(() => {
    const c = { mine: 0, requests: 0, sent: 0 };
    conn.rows.forEach((r) => {
      if (r.status === 'accepted') c.mine += 1;
      else if (r.requester_id === user.id) c.sent += 1;
      else c.requests += 1;
    });
    return c;
  }, [conn.rows, user.id]);

  useEffect(() => {
    let off = false;
    supabase.from('profiles').select('id', { count: 'exact', head: true }).not('full_name', 'is', null)
      .then((r) => { if (!off && !r.error) setMembers(r.count || 0); }, () => {});
    supabase.from('memberships').select('plan,expires_at').eq('user_id', user.id).maybeSingle()
      .then((r) => { if (!off && r.data && new Date(r.data.expires_at) > new Date()) setPlan(r.data.plan); }, () => {});
    (async () => {
      const [j, e] = await Promise.all([
        supabase.from('jobs').select('id,title,created_at,city,business:businesses(name,logo_url)').eq('status', 'open').order('created_at', { ascending: false }).limit(3),
        supabase.from('events').select('id,title,starts_at,created_at,cover_url,location').eq('status', 'active').gte('starts_at', new Date().toISOString()).order('starts_at').limit(3),
      ]);
      if (off) return;
      const rows = [
        ...(j.error ? [] : (j.data || []).map((x) => ({ key: `j${x.id}`, type: 'Job Opportunity', title: x.title, by: x.business?.name || 'a member', when: ago(x.created_at), img: x.business?.logo_url, icon: Briefcase, to: 'jobs', at: x.created_at }))),
        ...(e.error ? [] : (e.data || []).map((x) => ({ key: `e${x.id}`, type: 'Event', title: x.title, by: x.location || 'Online', when: new Date(x.starts_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), img: x.cover_url, icon: CalendarDays, to: 'events', at: x.created_at || x.starts_at, event: true }))),
      ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 4);
      setTrend(rows);
    })();
    return () => { off = true; };
  }, [user.id]);

  const slides = useMemo(() => {
    const s = [];
    if (plan === 'free') s.push({ id: 'prime', icon: Crown, title: 'Upgrade to Prime', text: 'Unlock unlimited connections, premium features and more.', cta: 'Go Prime', to: 'membership', art: true });
    s.push({ id: 'ref', icon: Gift, title: 'Invite & earn rewards', text: 'Share your link. You both get wallet credits.', cta: 'Invite', to: 'referrals' });
    s.push({ id: 'ai', icon: Sparkles, title: 'Ask Connections AI', text: 'Business ideas, posts, replies and more.', cta: 'Try AI', to: 'ai' });
    return s;
  }, [plan]);

  useEffect(() => {
    const t = setInterval(() => setSlide((i) => (i + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length]);
  const cur = slides[slide % slides.length];

  const search = (e) => { e.preventDefault(); go('explore', { q: q.trim() }); };

  const QUICK = [
    [Briefcase, 'Post a Job', 'jobs'],
    [Users, 'Find Customers', 'leads'],
    [CalendarDays, 'Create Event', 'events'],
    [Sparkles, 'Ask AI', 'ai'],
  ];
  const STATS = [
    [Users, members === null ? '–' : members, 'Members', () => go('network', { tab: 'discover' })],
    [Link2, counts.mine, 'Connections', () => go('network', { tab: 'mine' })],
    [Bell, counts.requests, 'Requests', () => go('network', { tab: 'requests' }), counts.requests > 0],
    [Send, counts.sent, 'Sent', () => go('network', { tab: 'sent' })],
  ];

  return (
    <div className="d-hm">
      <section className="d-hm-hero">
        <div>
          <p>Welcome back,</p>
          <h1>{name} <span className="d-hm-wave">👋</span></h1>
          <small>Connect • Collaborate • Grow</small>
          {completion < 100 && (
            <button className="d-hm-fin" onClick={() => go('profile')}>Profile {completion}% · Finish it</button>
          )}
        </div>
        <HeroArt />
      </section>

      <form className="d-hm-searchrow" onSubmit={search}>
        <label className="d-hm-search">
          <Search size={21} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people, businesses, services…" />
        </label>
        <button type="button" className="d-hm-filter" onClick={() => go('explore')} aria-label="Filters"><Sliders /></button>
      </form>

      <div className="d-hm-quick">
        {QUICK.map(([Icon, label, to]) => (
          <button key={label} onClick={() => go(to)}>
            <span><Icon size={26} /></span>{label}
          </button>
        ))}
      </div>

      <section className="d-hm-banner">
        <div className="d-hm-bantext">
          <h3><cur.icon size={22} /> {cur.title}</h3>
          <p>{cur.text}</p>
        </div>
        <button className="d-hm-go" onClick={() => go(cur.to)}>{cur.cta} <ArrowRight size={16} /></button>
        {cur.art ? <CrownArt /> : <span className="d-hm-bigicon"><cur.icon size={54} /></span>}
        <div className="d-hm-dots">
          {slides.map((s, i) => <button key={s.id} className={i === slide % slides.length ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} />)}
        </div>
      </section>

      <div className="d-hm-sec"><h3><Sparkle /> Connections &amp; Activity</h3><button onClick={() => go('network')}>See all <ArrowRight size={16} /></button></div>
      <div className="d-hm-stats">
        {STATS.map(([Icon, v, label, fn, dot]) => (
          <button key={label} onClick={fn}>
            {dot && <i className="d-hm-reddot" />}
            <Icon size={30} /><b>{v}</b><span>{label}</span>
          </button>
        ))}
      </div>

      <section className="d-hm-qa">
        <div className="d-hm-qahead">
          <span className="d-hm-bolt"><Zap size={30} /></span>
          <div><h3>Quick Actions</h3><p>Post a job or find customers in one place</p></div>
          <button onClick={() => go('explore')}>Explore <ArrowRight size={15} /></button>
        </div>
        <div className="d-hm-qacards">
          <button onClick={() => go('jobs')}>
            <span className="d-hm-tile"><Briefcase size={32} /></span>
            <div><b>Post a Job</b><small>Hire talent or get hired</small></div>
            <i><ArrowRight size={16} /></i>
          </button>
          <button onClick={() => go('leads')}>
            <span className="d-hm-tile"><Handshake size={32} /></span>
            <div><b>Find Customers</b><small>Grow your business</small></div>
            <i><ArrowRight size={16} /></i>
          </button>
        </div>
      </section>

      <div className="d-hm-sec"><h3>🔥 Trending in Your Network</h3><button onClick={() => go('jobs')}>See all <ArrowRight size={16} /></button></div>
      {!trend && <Skel n={2} />}
      {trend && trend.length === 0 && (
        <div className="d-hm-empty">
          <Building2 size={26} />
          <p>No opportunities yet. Post a job or create an event to get things moving.</p>
          <div><button onClick={() => go('jobs')}>Post a job</button><button onClick={() => go('events')}>Create event</button></div>
        </div>
      )}
      <div className="d-hm-trend">
        {(trend || []).map((t) => (
          <button key={t.key} onClick={() => go(t.to)}>
            <span className="d-hm-thumb">{t.img ? <img src={t.img} alt="" loading="lazy" /> : <t.icon size={30} />}</span>
            <div>
              <em>{t.type}</em>
              <b>{t.title}</b>
              <small>{t.event ? `${t.by} · ${t.when}` : `Posted by ${t.by} · ${t.when}`}</small>
            </div>
            <i>View <ArrowRight size={14} /></i>
          </button>
        ))}
      </div>

      <Suggested user={user} go={go} />
    </div>
  );
}