import { useCallback, useEffect, useState } from 'react';
import { Gift, Copy, Share2, Users } from 'lucide-react';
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

  return (
    <div>
      <h2 className="d-title">Referrals</h2>
      <p className="d-sub">Invite friends. When they join with your code, you get ₹50 reward credits and they get ₹25.</p>
      {err && <p className="msg error">{err}</p>}
      {loading && <p className="d-sub">Loading…</p>}

      {me && (
        <section className="d-pform">
          <h3>Your referral code</h3>
          <div className="d-refcode">{me.referral_code || '—'}</div>
          {link && <small className="d-note">{link}</small>}
          <div className="d-biz-actions">
            <button className="btn btn-primary d-small solid" onClick={share}><Share2 size={16} /> Share</button>
            <button className="btn btn-outline d-small" onClick={copy}><Copy size={16} /> Copy link</button>
          </div>
        </section>
      )}

      {me && (
        <div className="d-tiles">
          <div className="d-tile"><span className="d-tile-ico"><Users size={18} /></span><b>{rows.length}</b><small>Friends joined</small></div>
          <div className="d-tile"><span className="d-tile-ico"><Gift size={18} /></span><b>₹{earned.toLocaleString('en-IN')}</b><small>Credits earned</small></div>
        </div>
      )}

      {me && !me.referred_by && (
        <form className="d-pform" onSubmit={claim}>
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
