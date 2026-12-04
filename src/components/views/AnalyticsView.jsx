import { useEffect, useState } from 'react';
import { TrendingUp, Eye, Users, ClipboardCheck, IndianRupee, BarChart3, Lightbulb, ChevronRight, Star } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const short = (n) => { const v = Number(n) || 0; return v >= 1e7 ? `${+(v / 1e7).toFixed(1)}Cr` : v >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(Math.round(v)); };
const dstr = (t) => new Date(t).toISOString().slice(0, 10);

function dayList(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(dstr(Date.now() - i * 86400000));
  return out;
}

const PERIODS = [[7, 'Last 7 Days'], [14, 'Last 14 Days'], [30, 'Last 30 Days']];

function Spark({ values }) {
  const w = 120; const h = 46;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [values.length === 1 ? w : (i / (values.length - 1)) * w, h - 4 - (v / max) * (h - 10)]);
  const line = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="an-spark" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill="rgba(139,92,246,0.22)" />
      <path d={line} fill="none" stroke="#7c3aed" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {last && <circle cx={Math.min(last[0], w - 3)} cy={last[1]} r="3" fill="#6d28d9" />}
    </svg>
  );
}

function Stat({ icon: Icon, value, label, note, trend, series }) {
  return (
    <div className="an-stat">
      <span className="an-ico"><Icon size={20} /></span>
      <b>{value}</b>
      <small>{label}</small>
      {trend != null ? <em className={trend >= 0 ? 'up' : 'down'}>{trend >= 0 ? '↑' : '↓'} {trend >= 0 ? '+' : ''}{trend}%</em> : <em className="flat">{note || ' '}</em>}
      <Spark values={series} />
    </div>
  );
}

const pct = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

export default function AnalyticsView({ user }) {
  const [biz, setBiz] = useState([]);
  const [bizId, setBizId] = useState('all');
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let off = false;
    (async () => {
      setLoading(true);
      const b = await supabase.from('businesses').select('id,name,rating_avg,rating_count').eq('owner_id', user.id).order('created_at');
      if (off) return;
      if (b.error) { setLoading(false); return setErr(/column|does not exist|schema cache/i.test(b.error.message) ? 'Run supabase/phase8_reviews.sql and phase9_leads_analytics.sql in the Supabase SQL Editor.' : b.error.message); }
      setBiz(b.data || []);
      const ids = (b.data || []).map((x) => x.id).filter((id) => bizId === 'all' || id === bizId);
      if (!ids.length) { setData({ views: [], enq: [], orders: [], ids }); return setLoading(false); }
      // fetch twice the period so we can compare with the one before it
      const since = new Date(Date.now() - days * 2 * 86400000).toISOString();
      const sinceDay = since.slice(0, 10);
      const [v, e, o] = await Promise.all([
        supabase.from('business_views').select('business_id,viewer_id,day').in('business_id', ids).gte('day', sinceDay).limit(10000),
        supabase.from('enquiries').select('id,business_id,status,created_at').in('business_id', ids).gte('created_at', since).limit(4000),
        supabase.from('orders').select('id,business_id,product_title,quantity,total,status,created_at').in('business_id', ids).gte('created_at', since).limit(4000),
      ]);
      if (off) return;
      setLoading(false);
      const bad = [v, e, o].find((r) => r.error);
      if (bad) return setErr(/does not exist|schema cache|relation/i.test(bad.error.message) ? 'Analytics is not set up yet. Run supabase/phase7_marketplace.sql and supabase/phase9_leads_analytics.sql in the Supabase SQL Editor.' : bad.error.message);
      setErr('');
      setData({ views: v.data || [], enq: e.data || [], orders: o.data || [], ids });
    })();
    return () => { off = true; };
  }, [user.id, bizId, days]);

  let body = null;
  if (data) {
    const cutDay = dstr(Date.now() - (days - 1) * 86400000);
    const cutTs = new Date(Date.now() - days * 86400000).toISOString();
    const curV = data.views.filter((x) => x.day >= cutDay);
    const prevV = data.views.filter((x) => x.day < cutDay);
    const curE = data.enq.filter((x) => x.created_at >= cutTs);
    const prevE = data.enq.filter((x) => x.created_at < cutTs);
    const curO = data.orders.filter((x) => x.created_at >= cutTs);
    const prevO = data.orders.filter((x) => x.created_at < cutTs);
    const live = (rows) => rows.filter((o) => o.status !== 'cancelled');
    const rev = (rows) => rows.filter((o) => o.status === 'delivered').reduce((s, o) => s + Number(o.total), 0);
    const liveO = live(curO);
    const visitors = new Set(curV.map((x) => x.viewer_id)).size;
    const earned = rev(curO);
    const pending = liveO.filter((o) => o.status !== 'delivered').reduce((s, o) => s + Number(o.total), 0);
    const conv = visitors ? Math.round(((curE.length + liveO.length) / visitors) * 100) : 0;

    const list = dayList(Math.min(days, 30));
    const series = (rows, key, f) => { const m = Object.fromEntries(list.map((d) => [d, 0])); rows.forEach((x) => { const d = key(x); if (m[d] != null) m[d] += f(x); }); return list.map((d) => m[d]); };
    const sViews = series(curV, (x) => x.day, () => 1);
    const sEnq = series(curE, (x) => dstr(x.created_at), () => 1);
    const sOrd = series(liveO, (x) => dstr(x.created_at), () => 1);
    const sRev = series(curO.filter((o) => o.status === 'delivered'), (x) => dstr(x.created_at), (x) => Number(x.total));

    const top = Object.values(
      liveO.reduce((m, o) => {
        m[o.product_title] = m[o.product_title] || { title: o.product_title, qty: 0, total: 0 };
        m[o.product_title].qty += o.quantity;
        m[o.product_title].total += Number(o.total);
        return m;
      }, {})
    ).sort((a, b) => b.total - a.total).slice(0, 5);
    const stageCount = (s) => curE.filter((x) => (x.status === 'closed' ? 'lost' : x.status) === s).length;
    const rated = biz.filter((b) => data.ids.includes(b.id) && b.rating_count > 0);
    const rc = rated.reduce((s, b) => s + b.rating_count, 0);
    const ra = rc ? rated.reduce((s, b) => s + Number(b.rating_avg) * b.rating_count, 0) / rc : 0;

    // chart
    const maxV = Math.max(1, ...sViews);
    const step = maxV <= 4 ? 1 : Math.pow(10, Math.floor(Math.log10(maxV / 3)));
    const top1 = Math.max(step * 3, Math.ceil(maxV / step) * step);
    const ticks = [0, 1, 2, 3].map((i) => Math.round((top1 / 3) * i));
    const W = 300; const H = 130;
    const pts = sViews.map((v, i) => [sViews.length === 1 ? W : (i / (sViews.length - 1)) * W, H - (v / top1) * H]);
    const path = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
    const lab = [0, Math.floor((list.length - 1) / 3), Math.floor(((list.length - 1) * 2) / 3), list.length - 1];
    const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

    body = (
      <>
        <div className="an-grid">
          <Stat icon={Eye} value={short(curV.length)} label="Page Views" note={`${visitors} visitor${visitors === 1 ? '' : 's'}`} trend={pct(curV.length, prevV.length)} series={sViews} />
          <Stat icon={Users} value={short(curE.length)} label="Enquiries" trend={pct(curE.length, prevE.length)} series={sEnq} />
          <Stat icon={ClipboardCheck} value={short(liveO.length)} label="Orders" note={curO.length - liveO.length ? `${curO.length - liveO.length} cancelled` : ''} trend={pct(liveO.length, live(prevO).length)} series={sOrd} />
          <Stat icon={IndianRupee} value={`₹${short(earned)}`} label="Revenue (Delivered)" note={pending ? `${money(pending)} in progress` : ''} trend={pct(earned, rev(prevO))} series={sRev} />
        </div>

        <section className="an-card">
          <div className="an-card-h"><span><BarChart3 size={22} /> Performance Overview</span><small>Page views per day</small></div>
          <div className="an-chart">
            <div className="an-y">{[...ticks].reverse().map((t) => <span key={t}>{short(t)}</span>)}</div>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Page views per day">
              {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2={W} y1={(H / 3) * i} y2={(H / 3) * i} stroke="#ece4ff" strokeDasharray="3 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
              <path d={`${path} L${W} ${H} L0 ${H} Z`} fill="rgba(139,92,246,0.18)" />
              <path d={path} fill="none" stroke="#6d28d9" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="an-x">{lab.map((i, k) => <span key={k}>{fmt(list[i])}</span>)}</div>
        </section>

        <section className="an-card">
          <div className="an-card-h"><span><TrendingUp size={22} /> Lead Pipeline</span><small>{conv}% visitors → lead/order</small></div>
          <div className="d-funnel">
            {[['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['converted', 'Converted'], ['lost', 'Lost']].map(([id, label]) => (
              <div key={id}><b>{stageCount(id)}</b><small>{label}</small></div>
            ))}
          </div>
        </section>

        <section className="an-card">
          <div className="an-card-h"><span><ClipboardCheck size={22} /> Top Products</span>{rc > 0 && <small><Star size={12} fill="currentColor" /> {ra.toFixed(1)} · {rc} review{rc === 1 ? '' : 's'}</small>}</div>
          {top.length === 0 && <p className="d-sub">No orders in this period.</p>}
          {top.map((t) => (
            <div className="d-toprow" key={t.title}><span>{t.title}</span><small>{t.qty} sold</small><b>{money(t.total)}</b></div>
          ))}
        </section>

        <div className="an-tip"><Lightbulb size={26} /><p><b>Pro Tip:</b> Keep posting quality content to attract more customers!</p><ChevronRight size={20} /></div>
      </>
    );
  }

  return (
    <div className="dk an">
      <section className="dk-hero">
        <div>
          <h1>Analytics <TrendingUp size={26} /></h1>
          <p>Track your business performance and growth insights</p>
        </div>
        <svg viewBox="0 0 150 110" className="dk-art" aria-hidden="true">
          {[[30, 62], [52, 52], [74, 40], [96, 28]].map(([x, y], i) => <rect key={i} x={x} y={y} width="16" height={100 - y} rx="3" fill={['#8b5cf6', '#9a73f7', '#a78bfa', '#b79cfb'][i]} />)}
          <rect x="116" y="14" width="26" height="86" rx="4" fill="#c4b5fd" /><rect x="112" y="76" width="30" height="30" rx="8" fill="#7c3aed" /><path d="M120 98v-8M127 98v-14M134 98v-10" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M20 72C60 66 100 44 132 8" fill="none" stroke="#ddd0ff" strokeWidth="2.5" /><path d="M128 6l10 0-4 10z" fill="#ddd0ff" />
        </svg>
      </section>
      {err && <p className="msg error">{err}</p>}
      <div className="an-bar">
        {PERIODS.map(([d, label]) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{label}</button>)}
      </div>
      {biz.length > 1 && (
        <select className="d-select wide" value={bizId} onChange={(e) => setBizId(e.target.value)} aria-label="Business">
          <option value="all">All businesses</option>
          {biz.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      )}
      {loading && <p className="d-sub">Loading…</p>}
      {!loading && !err && biz.length === 0 && <div className="d-empty"><TrendingUp size={22} /><p>Create a business to start seeing analytics.</p></div>}
      {!loading && !err && biz.length > 0 && body}
    </div>
  );
}
