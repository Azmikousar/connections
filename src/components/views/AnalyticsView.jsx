import { useEffect, useState } from 'react';
import { TrendingUp, Eye, Inbox, ShoppingBag, IndianRupee, Percent } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Stars from '../Stars.jsx';

const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

function dayList(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  return out;
}

function Tile({ icon: Icon, label, value, sub }) {
  return (
    <div className="d-tile">
      <span className="d-tile-ico"><Icon size={18} /></span>
      <b>{value}</b>
      <small>{label}</small>
      {sub && <em>{sub}</em>}
    </div>
  );
}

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
      const since = new Date(Date.now() - days * 86400000).toISOString();
      const sinceDay = since.slice(0, 10);
      const [v, e, o] = await Promise.all([
        supabase.from('business_views').select('business_id,viewer_id,day').in('business_id', ids).gte('day', sinceDay).limit(5000),
        supabase.from('enquiries').select('id,business_id,status,created_at').in('business_id', ids).gte('created_at', since).limit(2000),
        supabase.from('orders').select('id,business_id,product_title,quantity,total,status,created_at').in('business_id', ids).gte('created_at', since).limit(2000),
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
    const { views, enq, orders } = data;
    const visitors = new Set(views.map((x) => x.viewer_id)).size;
    const live = orders.filter((o) => o.status !== 'cancelled');
    const earned = orders.filter((o) => o.status === 'delivered').reduce((s, o) => s + Number(o.total), 0);
    const pending = live.filter((o) => o.status !== 'delivered').reduce((s, o) => s + Number(o.total), 0);
    const conv = visitors ? Math.round(((enq.length + live.length) / visitors) * 100) : 0;
    const list = dayList(Math.min(days, 30));
    const per = Object.fromEntries(list.map((d) => [d, 0]));
    views.forEach((x) => { if (per[x.day] != null) per[x.day] += 1; });
    const max = Math.max(1, ...Object.values(per));
    const top = Object.values(
      live.reduce((m, o) => {
        m[o.product_title] = m[o.product_title] || { title: o.product_title, qty: 0, total: 0 };
        m[o.product_title].qty += o.quantity;
        m[o.product_title].total += Number(o.total);
        return m;
      }, {})
    ).sort((a, b) => b.total - a.total).slice(0, 5);
    const stageCount = (s) => enq.filter((x) => (x.status === 'closed' ? 'lost' : x.status) === s).length;
    const rated = biz.filter((b) => data.ids.includes(b.id) && b.rating_count > 0);
    const rc = rated.reduce((s, b) => s + b.rating_count, 0);
    const ra = rc ? rated.reduce((s, b) => s + Number(b.rating_avg) * b.rating_count, 0) / rc : 0;

    body = (
      <>
        <div className="d-tiles">
          <Tile icon={Eye} label="Page views" value={views.length} sub={`${visitors} visitor${visitors === 1 ? '' : 's'}`} />
          <Tile icon={Inbox} label="Enquiries" value={enq.length} />
          <Tile icon={ShoppingBag} label="Orders" value={live.length} sub={`${orders.length - live.length} cancelled`} />
          <Tile icon={IndianRupee} label="Revenue (delivered)" value={money(earned)} sub={pending ? `${money(pending)} in progress` : null} />
          <Tile icon={Percent} label="Visitor → lead/order" value={`${conv}%`} />
          <Tile icon={TrendingUp} label="Average rating" value={rc ? ra.toFixed(1) : '–'} sub={rc ? `${rc} review${rc === 1 ? '' : 's'}` : 'No reviews yet'} />
        </div>

        <section className="d-pform">
          <h3>Page views per day</h3>
          <div className="d-bars" role="img" aria-label="Page views per day">
            {list.map((d) => (
              <span key={d} className="d-bar" title={`${d}: ${per[d]}`}>
                <i style={{ height: `${(per[d] / max) * 100}%` }} />
              </span>
            ))}
          </div>
          <div className="d-bars-axis"><small>{list[0].slice(5)}</small><small>{list[list.length - 1].slice(5)}</small></div>
        </section>

        <section className="d-pform">
          <h3>Lead pipeline</h3>
          <div className="d-funnel">
            {[['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['converted', 'Converted'], ['lost', 'Lost']].map(([id, label]) => (
              <div key={id}><b>{stageCount(id)}</b><small>{label}</small></div>
            ))}
          </div>
        </section>

        <section className="d-pform">
          <h3>Top products</h3>
          {top.length === 0 && <p className="d-sub">No orders in this period.</p>}
          {top.map((t) => (
            <div className="d-toprow" key={t.title}><span>{t.title}</span><small>{t.qty} sold</small><b>{money(t.total)}</b></div>
          ))}
        </section>
        {rc > 0 && <p className="d-sub"><Stars value={ra} size={14} /> average across your businesses</p>}
      </>
    );
  }

  return (
    <div>
      <h2 className="d-title">Analytics</h2>
      <p className="d-sub">How your businesses are performing.</p>
      {err && <p className="msg error">{err}</p>}
      <div className="d-two">
        {biz.length > 1 && (
          <select className="d-select wide" value={bizId} onChange={(e) => setBizId(e.target.value)} aria-label="Business">
            <option value="all">All businesses</option>
            {biz.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        <select className="d-select wide" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>
      {loading && <p className="d-sub">Loading…</p>}
      {!loading && !err && biz.length === 0 && <div className="d-empty"><TrendingUp size={22} /><p>Create a business to start seeing analytics.</p></div>}
      {!loading && !err && biz.length > 0 && body}
    </div>
  );
}
