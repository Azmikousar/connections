import { useCallback, useEffect, useState } from 'react';
import { Gift, Copy, Share2, Users, Tag, Megaphone, UserPlus, UserCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { setupError } from '../../lib/util';

const fail = (e) => setupError(e, 'Referrals', 'phase13_wallet_referrals.sql');

export default function ReferralsView({ user, onToast }) {
  const [me, setMe] = useState(null);
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [earned, setEarned] = useState(0);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [p, r, t] = await Promise.all([
      supabase.from('profiles').select('referral_code,referred_by').eq('id', user.id).maybeSingle(),
      supabase.from('referrals').select('*').eq('referrer_id', user.id).order('created_at', { ascending: false }),
      supabase.from('wallet_transactions').select('amount,kind').eq('user_id', user.id),
    ]);
    setLoading(false);
    const bad = [p, r, t].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setMe(p.data);
    setRows(r.data || []);
    setEarned((t.data || []).filter((x) => x.kind === 'referral_reward').reduce((s, x) => s + Number(x.amount), 0));
    const ids = (r.data || []).map((x) => x.referred_id);
    if (ids.length) {
      const n = await supabase.from('profiles').select('id,full_name').in('id', ids);
      setNames(Object.fromEntries((n.data || []).map((x) => [x.id, x.full_name])));
    }
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  const link = me && me.referral_code ? `${window.location.origin}/?ref=${me.referral_code}` : '';

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); onToast('Link copied'); } catch { onToast(link); }
  };
  const share = async () => {
    const text = `Join me on Connections: ${link}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Connections', text, url: link });
      else await copy();
    } catch (e) {
      if (e && e.name !== 'AbortError') onToast(link);
    }
  };

  const claim = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const { data, error } = await supabase.rpc('claim_referral', { p_code: code.trim() });
    setBusy(false);
    if (error) return setErr(fail(error));
    onToast(`Code applied: +₹${data} credits`);
    setCode('');
    load();
  };

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(me.referral_code); onToast('Code copied'); } catch { onToast(me.referral_code); }
  };

  return (
    <div className="hx rf">
      <section className="hx-hero">
        <div>
          <span className="hx-pill"><Gift size={14} /> Refer &amp; Earn</span>
          <h1>Invite Friends<br /><em>Earn Rewards</em></h1>
          <p>When they join with your code, <b>you get ₹50</b> reward credits and they get ₹25.</p>
          <i aria-hidden="true" />
        </div>
        <svg viewBox="0 0 150 150" className="hx-art" aria-hidden="true">
          <circle cx="78" cy="80" r="62" fill="rgba(196,170,255,0.35)" />
          <rect x="38" y="70" width="80" height="62" rx="6" fill="#ede4ff" /><rect x="32" y="56" width="92" height="22" rx="6" fill="#f6f0ff" />
          <rect x="70" y="56" width="16" height="76" fill="#7c3aed" />
          <path d="M78 56c-22-26-40-6-22 0zM78 56c22-26 40-6 22 0z" fill="#6d28d9" />
          <circle cx="30" cy="40" r="13" fill="#fbbf24" /><path d="M30 33l2 5 5 .5-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3 5-.5z" fill="#fde68a" />
          <circle cx="126" cy="36" r="9" fill="#fbbf24" /><circle cx="122" cy="116" r="14" fill="#fbbf24" />
          <path d="M18 100l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#8b5cf6" />
        </svg>
      </section>
      {err && <p className="msg error">{err}</p>}
      {loading && <p className="d-sub">Loading…</p>}

      {me && (
        <section className="hx-card">
          <div className="hx-card-h"><span><Tag size={20} /> Your Referral Code</span><small><Megaphone size={13} /> Share the opportunity</small></div>
          <div className="rf-code"><b>{me.referral_code || '—'}</b><button onClick={copyCode} aria-label="Copy code"><Copy size={18} /></button></div>
          <button className="hx-solid" onClick={share}><Share2 size={17} /> Share</button>
          <button className="hx-ghost" onClick={copy}><Copy size={16} /> Copy Link</button>
        </section>
      )}

      {me && (
        <div className="hx-stats">
          <div><span><Users size={20} /></span><div><b>{rows.length}</b><small>Friends Joined</small></div></div>
          <div><span><Gift size={20} /></span><div><b>₹{earned.toLocaleString('en-IN')}</b><small>Your Rewards</small></div></div>
        </div>
      )}

      <div className="hx-sec"><i /><h3>How It Works</h3><i /></div>
      <div className="rf-steps">
        <div><em>1</em><UserPlus size={24} /><b>Invite Friends</b><small>Share your referral code or link</small></div>
        <div><em>2</em><UserCheck size={24} /><b>They Join</b><small>Your friend signs up using your code</small></div>
        <div><em>3</em><Gift size={24} /><b>Earn Rewards</b><small>Get ₹50 and they get ₹25</small></div>
      </div>

      {me && !me.referred_by && (
        <form className="hx-card" onSubmit={claim}>
          <h3>Have a friend's code?</h3>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. CN4F2A9C" maxLength={20} required />
          <button className="btn btn-primary" disabled={busy || !code.trim()}>{busy ? 'Applying…' : 'Apply code'}</button>
        </form>
      )}

      <h3 className="d-h">Friends who joined</h3>
      <div className="d-list tight">
        {!loading && rows.length === 0 && <div className="d-empty"><Users size={22} /><p>No one yet. Share your link to get started.</p></div>}
        {rows.map((r) => (
          <div className="d-card" key={r.id}>
            <div className="d-card-main"><b>{names[r.referred_id] || 'New member'}</b><small>{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>
            <b className="d-plus">+{Number(r.reward)}</b>
          </div>
        ))}
      </div>
      <p className="d-note">Credits are rewards for Connections and cannot be withdrawn as cash. A business referral programme is planned for later.</p>
    </div>
  );
}
