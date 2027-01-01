import { useEffect, useState } from 'react';
import {
  LogOut, ShieldCheck, Lock, Bell, Download as DownloadIcon, Trash2, ChevronDown, Crown, Wallet, Gift, UserRound, Check,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

const SHORTCUTS = [
  { icon: UserRound, label: 'My Profile', go: 'profile' },
  { icon: Crown, label: 'Membership', go: 'membership' },
  { icon: Wallet, label: 'Wallet', go: 'wallet' },
  { icon: Gift, label: 'Referrals', go: 'referrals' },
];

const PREF_ROWS = [['requests', 'Requests', 'Connections, enquiries, applications, partnerships'], ['activity', 'Activity', 'Likes, comments, orders, reviews, bookings'], ['events', 'Events', 'Event registrations']];

const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-');

function Panel({ icon: Icon, title, open, onToggle, children }) {
  return (
    <section className={`st-panel ${open ? 'open' : ''}`}>
      <button className="st-row" onClick={onToggle} aria-expanded={open}><span><Icon size={18} /></span><b>{title}</b><ChevronDown size={18} /></button>
      {open && <div className="st-body">{children}</div>}
    </section>
  );
}

function Password() {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (a.length < 8) return setMsg(['error', 'Use at least 8 characters.']);
    if (a !== b) return setMsg(['error', 'The two passwords do not match.']);
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: a });
    setBusy(false);
    if (error) return setMsg(['error', error.message]);
    setA(''); setB('');
    setMsg(['ok', 'Password updated. You can now also sign in with it.']);
  };
  return (
    <form onSubmit={save} className="st-form">
      <label className="d-field"><span>New password</span><input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} minLength={8} required /></label>
      <label className="d-field"><span>Confirm new password</span><input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} required /></label>
      {msg && <p className={`msg ${msg[0] === 'ok' ? 'info' : 'error'}`}>{msg[1]}</p>}
      <button className="st-btn" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
    </form>
  );
}

function Prefs({ user }) {
  const [muted, setMuted] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    supabase.from('user_prefs').select('muted').eq('user_id', user.id).maybeSingle().then(({ data, error }) => {
      if (error) setErr(/does not exist|schema cache/i.test(error.message) ? 'Run supabase/phase27_settings.sql in the Supabase SQL Editor to enable this.' : error.message);
      setMuted(data?.muted || []);
    });
  }, [user.id]);
  const flip = async (g) => {
    const next = muted.includes(g) ? muted.filter((x) => x !== g) : [...muted, g];
    setMuted(next);
    const { error } = await supabase.from('user_prefs').upsert({ user_id: user.id, muted: next, updated_at: new Date().toISOString() });
    if (error) { setErr(error.message); setMuted(muted); } else setErr('');
  };
  if (!muted) return <p className="d-sub">Loading…</p>;
  return (
    <>
      {PREF_ROWS.map(([g, label, hint]) => (
        <label className="st-toggle" key={g}>
          <span><b>{label}</b><small>{hint}</small></span>
          <input type="checkbox" checked={!muted.includes(g)} onChange={() => flip(g)} /><i />
        </label>
      ))}
      <p className="d-note">Turned-off groups are hidden from your Notifications page.</p>
      {err && <p className="msg error">{err}</p>}
    </>
  );
}

function Devices({ user }) {
  const [msg, setMsg] = useState('');
  const out = async () => {
    if (!window.confirm('Sign out of every device, including this one?')) return;
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) setMsg(error.message);
  };
  return (
    <>
      <div className="st-kv"><span>Signed in as</span><b>{user.email || user.phone}</b></div>
      <div className="st-kv"><span>Last sign-in</span><b>{fmt(user.last_sign_in_at)}</b></div>
      <div className="st-kv"><span>Account created</span><b>{fmt(user.created_at)}</b></div>
      <p className="d-note">If you see a sign-in you do not recognise, change your password and sign out of all devices.</p>
      {msg && <p className="msg error">{msg}</p>}
      <button className="st-btn outline" onClick={out}><LogOut size={16} /> Sign out of all devices</button>
    </>
  );
}

const DATA_SOURCES = [
  ['profile', (u) => supabase.from('profiles').select('*').eq('id', u.id)],
  ['posts', (u) => supabase.from('posts').select('*').eq('author_id', u.id)],
  ['connections', () => supabase.from('connections').select('*')],
  ['orders_placed', (u) => supabase.from('orders').select('*').eq('buyer_id', u.id)],
  ['saved_jobs', (u) => supabase.from('saved_jobs').select('*').eq('user_id', u.id)],
  ['job_applications', (u) => supabase.from('job_applications').select('*').eq('applicant_id', u.id)],
  ['home_service_bookings', (u) => supabase.from('cs_bookings').select('*').eq('customer_id', u.id)],
  ['notifications', (u) => supabase.from('notifications').select('*').eq('user_id', u.id).limit(500)],
];

function Download({ user }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const out = { exported_at: new Date().toISOString(), account: { id: user.id, email: user.email || null, phone: user.phone || null, created_at: user.created_at } };
    for (const [key, q] of DATA_SOURCES) {
      try { const { data, error } = await q(user); if (!error) out[key] = data; } catch { /* skip */ }
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'connections-my-data.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setBusy(false);
  };
  return (
    <>
      <p className="d-note">Downloads a JSON file with your profile, posts, connections, orders, saved jobs, applications, bookings and notifications.</p>
      <button className="st-btn" onClick={run} disabled={busy}><DownloadIcon size={16} /> {busy ? 'Preparing…' : 'Download my data'}</button>
    </>
  );
}

function Danger({ user }) {
  const [req, setReq] = useState(undefined);
  const [kind, setKind] = useState('deactivate');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const load = () => supabase.from('account_requests').select('*').eq('user_id', user.id).eq('status', 'open').maybeSingle().then(({ data, error }) => {
    if (error) setErr(/does not exist|schema cache/i.test(error.message) ? 'Run supabase/phase27_settings.sql in the Supabase SQL Editor to enable this.' : error.message);
    setReq(data || null);
  });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async (e) => {
    e.preventDefault();
    if (!window.confirm(kind === 'delete' ? 'Request permanent deletion of your account and data?' : 'Request deactivation of your account?')) return;
    const { error } = await supabase.from('account_requests').insert({ user_id: user.id, kind, reason: reason.trim() || null });
    if (error) setErr(error.message); else { setErr(''); load(); }
  };
  const cancel = async () => {
    const { error } = await supabase.from('account_requests').update({ status: 'cancelled' }).eq('id', req.id);
    if (error) setErr(error.message); else load();
  };
  if (req === undefined) return <p className="d-sub">Loading…</p>;
  if (req) return (
    <>
      <p className="msg info"><Check size={14} /> Your {req.kind === 'delete' ? 'deletion' : 'deactivation'} request was sent on {fmt(req.created_at)}. Our team will process it and confirm with you.</p>
      {err && <p className="msg error">{err}</p>}
      <button className="st-btn outline" onClick={cancel}>Cancel request</button>
    </>
  );
  return (
    <form onSubmit={send} className="st-form">
      <div className="st-seg">
        <button type="button" className={kind === 'deactivate' ? 'on' : ''} onClick={() => setKind('deactivate')}>Deactivate</button>
        <button type="button" className={kind === 'delete' ? 'on' : ''} onClick={() => setKind('delete')}>Delete</button>
      </div>
      <p className="d-note">{kind === 'delete' ? 'Deletion removes your account and its data and cannot be undone.' : 'Deactivation hides your account until you ask us to restore it.'} Requests are reviewed by our team, not applied instantly.</p>
      <label className="d-field"><span>Reason (optional)</span><textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      {err && <p className="msg error">{err}</p>}
      <button className="st-btn danger"><Trash2 size={16} /> Send {kind} request</button>
    </form>
  );
}

export default function SettingsView({ user, name, go }) {
  const [open, setOpen] = useState(null);
  const t = (id) => () => setOpen(open === id ? null : id);
  return (
    <div className="dk st">
      <section className="dk-hero">
        <div>
          <h1>Settings</h1>
          <p>{name}<br />{user.email || user.phone}</p>
        </div>
        <svg viewBox="0 0 150 110" className="dk-art" aria-hidden="true">
          <circle cx="86" cy="56" r="40" fill="#8b5cf6" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="80" y="8" width="12" height="16" rx="3" fill="#8b5cf6" transform={`rotate(${a} 86 56)`} />)}
          <circle cx="86" cy="56" r="20" fill="#3b1480" /><circle cx="86" cy="56" r="9" fill="#c4b5fd" />
          <circle cx="30" cy="30" r="10" fill="#a78bfa" /><circle cx="30" cy="30" r="4" fill="#3b1480" />
        </svg>
      </section>

      <section className="st-card">
        <h3>Shortcuts</h3>
        <div className="st-quick">
          {SHORTCUTS.map(({ icon: Icon, label, go: to }) => (
            <button key={label} onClick={() => go(to)}><span><Icon size={20} /></span>{label}</button>
          ))}
        </div>
      </section>

      <section className="st-card">
        <h3>Account</h3>
        <Panel icon={Lock} title="Change password" open={open === 'pw'} onToggle={t('pw')}><Password /></Panel>
        <Panel icon={Bell} title="Notification preferences" open={open === 'np'} onToggle={t('np')}><Prefs user={user} /></Panel>
        <Panel icon={ShieldCheck} title="Login activity & devices" open={open === 'dev'} onToggle={t('dev')}><Devices user={user} /></Panel>
        <Panel icon={DownloadIcon} title="Download my data" open={open === 'dl'} onToggle={t('dl')}><Download user={user} /></Panel>
        <Panel icon={Trash2} title="Deactivate or delete account" open={open === 'del'} onToggle={t('del')}><Danger user={user} /></Panel>
      </section>

      <button className="st-out" onClick={() => supabase.auth.signOut()}><LogOut size={19} /> Sign out</button>
    </div>
  );
}