import { useCallback, useEffect, useState } from 'react';
import { Briefcase, MapPin, CalendarDays, Phone, Check, Wallet, Clock, Hourglass } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { money } from '../../lib/util';
import { fail, SLOT_TEXT, dayText } from '../../lib/cs';

/* ---------- Application form ---------- */
function Apply({ user, name, cats, onChanged, onToast }) {
  const [f, setF] = useState({ full_name: name || '', phone: '', city: '', experience_years: '0', about: '' });
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const submit = async (e) => {
    e.preventDefault();
    if (!picked.length) return setErr('Choose at least one kind of work you can do.');
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('cs_pros').insert({
      user_id: user.id, full_name: f.full_name.trim(), phone: f.phone.trim(), city: f.city.trim(),
      experience_years: Number(f.experience_years) || 0, category_ids: picked, about: f.about.trim() || null,
    });
    setBusy(false);
    if (error) setErr(fail(error)); else { onToast('Application sent'); onChanged(); }
  };
  return (
    <div className="hs-page">
      <section className="cs-join">
        <Briefcase size={26} />
        <div><b>Work with Connections</b><p>Join our team, serve customers at their homes and earn a monthly salary from Connections. Apply below. Our team will review your application.</p></div>
      </section>
      <form className="hs-form" onSubmit={submit}>
        <label className="d-field"><span>Full name</span><input value={f.full_name} onChange={set('full_name')} required maxLength={80} /></label>
        <div className="hs-two">
          <label className="d-field"><span>Phone</span><input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} required /></label>
          <label className="d-field"><span>City</span><input value={f.city} onChange={set('city')} required maxLength={60} /></label>
        </div>
        <label className="d-field"><span>Years of experience</span><input type="number" min="0" max="60" value={f.experience_years} onChange={set('experience_years')} required /></label>
        <div className="d-field"><span>Work you can do</span>
          <div className="cs-pick">{cats.filter((c) => c.active).map((c) => <button type="button" key={c.id} className={picked.includes(c.id) ? 'on' : ''} onClick={() => toggle(c.id)}>{c.name}</button>)}</div>
        </div>
        <label className="d-field"><span>About you (optional)</span><textarea rows={3} maxLength={600} value={f.about} onChange={set('about')} placeholder="Your skills, past work, languages…" /></label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Apply to join'}</button>
      </form>
    </div>
  );
}

/* ---------- Approved team member ---------- */
function Dash({ pro, onToast }) {
  const [sub, setSub] = useState('open');
  const [open, setOpen] = useState(null);
  const [mine, setMine] = useState(null);
  const [pays, setPays] = useState([]);
  const [err, setErr] = useState('');
  const [payFor, setPayFor] = useState(null);

  const load = useCallback(async () => {
    const [o, m, p] = await Promise.all([
      supabase.rpc('cs_open_jobs'),
      supabase.from('cs_bookings').select('*').eq('pro_id', pro.id).order('scheduled_date', { ascending: false }).limit(200),
      supabase.from('cs_payouts').select('*').eq('pro_id', pro.id).order('paid_on', { ascending: false }),
    ]);
    const bad = [o, m, p].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setOpen(o.data || []);
    setMine(m.data || []);
    setPays(p.data || []);
  }, [pro.id]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, args, ok) => {
    const { error } = await supabase.rpc(fn, args);
    if (error) setErr(fail(error)); else { onToast(ok); load(); }
  };
  const done = (b, method) => { setPayFor(null); run('cs_complete', { p_id: b.id, p_method: method }, 'Job completed'); };

  const active = (mine || []).filter((b) => b.status === 'assigned');
  const finished = (mine || []).filter((b) => b.status === 'completed');
  const collected = finished.reduce((s, b) => s + Number(b.price), 0);
  const paid = pays.reduce((s, x) => s + Number(x.amount), 0);

  return (
    <div className="hs-page">
      {err && <p className="msg error">{err}</p>}
      <div className="cs-sub">
        {[['open', `Open jobs${open ? ` (${open.length})` : ''}`], ['mine', `My jobs${active.length ? ` (${active.length})` : ''}`], ['pay', 'Earnings']].map(([id, label]) => <button key={id} className={sub === id ? 'on' : ''} onClick={() => setSub(id)}>{label}</button>)}
      </div>

      {sub === 'open' && (
        <div className="hs-list">
          {open && open.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>No open jobs for your skills right now. New requests appear here.</p></div>}
          {(open || []).map((j) => (
            <article className="hs-bk" key={j.id}>
              <div className="hs-bk-top"><b>{j.service_name}</b><b className="hs-price">{money(j.price)}</b></div>
              <p><CalendarDays size={14} /> {dayText(j.scheduled_date)} · {SLOT_TEXT[j.slot]}</p>
              <p><MapPin size={14} /> {j.city}</p>
              <div className="hs-bk-foot"><small>Customer details are shown after you accept.</small><span className="hs-acts"><button className="solid" onClick={() => run('cs_claim', { p_id: j.id }, 'Job accepted')}>Accept job</button></span></div>
            </article>
          ))}
        </div>
      )}

      {sub === 'mine' && (
        <div className="hs-list">
          {mine && mine.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>You have no jobs yet. Accept one from Open jobs.</p></div>}
          {(mine || []).filter((b) => b.status !== 'cancelled').map((b) => (
            <article className="hs-bk" key={b.id}>
              <div className="hs-bk-top"><b>{b.service_name}</b><span className={`hs-st ${b.status === 'completed' ? 's-completed' : 's-accepted'}`}>{b.status === 'completed' ? 'Completed' : 'To do'}</span></div>
              <p><CalendarDays size={14} /> {dayText(b.scheduled_date)} · {SLOT_TEXT[b.slot]}</p>
              <p><MapPin size={14} /> {b.address}, {b.city}</p>
              <p><Phone size={14} /> {b.customer_name} · <a href={`tel:${b.customer_phone.replace(/[^+\d]/g, '')}`}>{b.customer_phone}</a></p>
              {b.notes && <p className="hs-note">“{b.notes}”</p>}
              <div className="hs-bk-foot">
                <b>Collect {money(b.price)}</b>
                {b.status === 'assigned' && (
                  <span className="hs-acts">
                    <button className="solid" onClick={() => setPayFor(payFor === b.id ? null : b.id)}>Mark completed</button>
                    <button onClick={() => window.confirm('Give this job back?') && run('cs_release', { p_id: b.id }, 'Job released')}>Release</button>
                  </span>
                )}
                {b.status === 'completed' && <small>Paid by {b.paid_method === 'upi' ? 'UPI' : 'cash'}</small>}
              </div>
              {payFor === b.id && (
                <div className="cs-paybox"><span>How did the customer pay you?</span><div><button onClick={() => done(b, 'cash')}>Cash</button><button onClick={() => done(b, 'upi')}>UPI</button></div></div>
              )}
            </article>
          ))}
        </div>
      )}

      {sub === 'pay' && (
        <>
          <div className="cs-earn">
            <div><small>Monthly salary</small><b>{pro.monthly_salary != null ? money(pro.monthly_salary) : 'Not set yet'}</b></div>
            <div><small>Salary received</small><b>{money(paid)}</b></div>
            <div><small>Jobs completed</small><b>{finished.length}</b></div>
            <div><small>Customer payments collected</small><b>{money(collected)}</b></div>
          </div>
          <p className="d-note">Your salary is fixed by Connections and paid to you by the company; each payment is recorded below. Money collected from customers belongs to Connections.</p>
          <h3 className="hs-h3">Salary payments</h3>
          <div className="hs-list">
            {pays.length === 0 && <div className="d-empty"><Wallet size={22} /><p>No salary payments recorded yet.</p></div>}
            {pays.map((x) => <div className="cs-payrow" key={x.id}><div><b>{x.period}</b><small>{new Date(`${x.paid_on}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}{x.note ? ` · ${x.note}` : ''}</small></div><b>{money(x.amount)}</b></div>)}
          </div>
        </>
      )}
    </div>
  );
}

export default function CsWork({ user, name, pro, cats, onChanged, onToast }) {
  if (!pro) return <Apply user={user} name={name} cats={cats} onChanged={onChanged} onToast={onToast} />;
  if (pro.status === 'approved') return <Dash pro={pro} onToast={onToast} />;
  const MSG = {
    pending: ['Application under review', 'We have received your application. You will get a notification when it is approved.', Hourglass],
    rejected: ['Application not approved', 'Sorry, your application was not approved this time.', Clock],
    suspended: ['Account paused', 'Your team account is paused. Please contact Connections.', Clock],
  }[pro.status];
  const Ic = MSG[2];
  return <div className="d-empty"><Ic size={24} /><p><b>{MSG[0]}</b><br />{MSG[1]}</p></div>;
}