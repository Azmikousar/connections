import { useCallback, useEffect, useState } from 'react';
import { Briefcase, MapPin, CalendarDays, Phone, Clock, Hourglass, BarChart3, Wallet, ClipboardList, Rocket, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { money } from '../../lib/util';
import { fail, SLOT_TEXT, dayText, STEPS, stepOf, pctText } from '../../lib/cs';
import { EarningsTab, PayoutsTab, Breakdown, Track } from './CsEarnings';
import { ClientCard, RateBox, Stars } from './CsReviews';
import { JobCard } from './CsJobCard.jsx';
const SHORT = ['Received', 'Accepted', 'In progress', 'Completed', 'Awaiting confirmation', 'Earnings pending', 'Ready for payout', 'Payout processing', 'Paid'];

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
        <div><b>Work with Connections</b><p>Join our team, serve customers at their homes and earn a share of every job you complete. Apply below. Our team will review your application.</p></div>
      </section>
      <ol className="cs-steps">
        {[['Choose your work', 'Pick the services you can do'], ['Create your profile', 'Add your details & experience'], ['Get approved', 'Our team reviews your application'], ['Receive client requests', 'Accept jobs, serve clients and earn']].map(([t, d], i) => <li key={t}><i>{i + 1}</i><div><b>{t}</b><small>{d}</small></div></li>)}
      </ol>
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
  const [earn, setEarn] = useState([]);
  const [cards, setCards] = useState({});
  const [reviews, setReviews] = useState({});
  const [pics, setPics] = useState({});
  const [err, setErr] = useState('');
  const [payFor, setPayFor] = useState(null);

  const load = useCallback(async () => {
    const [o, m, e] = await Promise.all([
      supabase.rpc('cs_open_jobs'),
      supabase.from('cs_bookings').select('*').eq('pro_id', pro.id).order('scheduled_date', { ascending: false }).limit(200),
      supabase.from('cs_earnings').select('*').eq('pro_id', pro.id).order('created_at', { ascending: false }).limit(500),
    ]);
    const bad = [o, m, e].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setOpen(o.data || []);
    setMine(m.data || []);
    setEarn(e.data || []);
    const custIds = [...new Set((m.data || []).map((b) => b.customer_id).filter(Boolean))];
    if (custIds.length) {
      const pr = await supabase.from('profiles').select('id, avatar_url').in('id', custIds);
      setPics(Object.fromEntries((pr.data || []).map((x) => [x.id, x.avatar_url])));
    }
    const ids = [...(o.data || []).map((x) => x.id), ...(m.data || []).filter((b) => b.status !== 'cancelled').map((b) => b.id)];
    if (ids.length) {
      const [c, r] = await Promise.all([
        supabase.rpc('cs_client_cards', { p_ids: ids }),
        supabase.from('cs_reviews').select('booking_id, rating, comment').eq('reviewer_id', pro.user_id).eq('kind', 'pro_to_client'),
      ]);
      setCards(Object.fromEntries((c.data || []).map((x) => [x.booking_id, x])));
      setReviews(Object.fromEntries((r.data || []).map((x) => [x.booking_id, x])));
    }
  }, [pro.id, pro.user_id]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, args, ok) => {
    const { error } = await supabase.rpc(fn, args);
    if (error) setErr(fail(error)); else { onToast(ok); load(); }
  };
  const done = (b, method) => { setPayFor(null); run('cs_complete', { p_id: b.id, p_method: method }, 'Job marked completed'); };

  const eMap = Object.fromEntries(earn.map((x) => [x.booking_id, x]));
  const active = (mine || []).filter((b) => ['assigned', 'in_progress'].includes(b.status));

  return (
    <div className="hs-page">
      {err && <p className="msg error">{err}</p>}
      <div className="cs-mgmt"><h2>Manage Your Business</h2><p>Track your jobs, manage client requests and grow your business.</p></div>
      <div className="cs2-tiles">
        {[['open', Briefcase, 'Client Requests', open && open.length], ['mine', ClipboardList, 'My Jobs', active.length], ['pay', BarChart3, 'Earnings & Growth', 0], ['hist', Wallet, 'Payouts', 0]].map(([id, Ic, label, n]) => (
          <button key={id} className={sub === id ? 'on' : ''} onClick={() => setSub(id)}><Ic size={22} />{n ? <i>{n}</i> : null}<span>{label}</span></button>
        ))}
      </div>

      {sub === 'open' && (
        <div className="hs-list">
          <p className="d-note">Clients looking for a professional in your skills. Accept a request to see their phone number and address.</p>
          {open && open.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>No client requests for your skills right now. New requests appear here.</p></div>}
          {(open || []).map((j) => (
            <article className="hs-bk" key={j.id}>
              <div className="hs-bk-top"><b>{j.service_name}</b><span className="hs-st">{STEPS[0]}</span></div>
              <ClientCard c={cards[j.id]} />
              <p><CalendarDays size={14} /> {dayText(j.scheduled_date)} · {SLOT_TEXT[j.slot]}</p>
              <p><MapPin size={14} /> {j.city}</p>
              <table className="cs-brk">
                <tbody>
                  <tr><td>Customer service price</td><td>{money(j.price)}</td></tr>
                  <tr><td>Connections commission ({pctText(j.commission_pct)})</td><td className="neg">-{money(j.commission_amount)}</td></tr>
                  <tr className="tot"><td>Your estimated earnings ({pctText(100 - Number(j.commission_pct))})</td><td>{money(j.pro_amount)}</td></tr>
                </tbody>
              </table>
              <p className="cs-willearn">You will earn approximately {money(j.pro_amount)} from this booking.</p>
              <div className="hs-bk-foot"><small>Customer details are shown after you accept.</small><span className="hs-acts"><button className="solid" onClick={() => run('cs_claim', { p_id: j.id }, 'Job accepted')}>Accept job</button></span></div>
            </article>
          ))}
        </div>
      )}

      {sub === 'mine' && (
        <div className="hs-list">
          {mine && mine.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>You have no jobs yet. Accept one from Open jobs.</p></div>}
          {(mine || []).filter((b) => b.status !== 'cancelled').map((b) => {
            const e = eMap[b.id];
            const step = stepOf(b, e);
            const c = cards[b.id];
            const since = c && c.member_since ? new Date(c.member_since).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : null;
            return (
              <JobCard key={b.id}
                avatar={(c && c.avatar_url) || pics[b.customer_id]} name={(c && c.client_name) || b.customer_name}
                tone={step === 8 || step === 3 ? 'done' : step >= 4 ? 'warn' : 'pending'} status={SHORT[step]}
                lines={c ? <>
                  <small><CalendarDays size={12} /> {since ? `Member since ${since} • ` : ''}{c.jobs_done} {c.jobs_done === 1 ? 'job' : 'jobs'} booked</small>
                  <small>{c.rating_count > 0 ? <><Stars value={c.rating_avg} size={13} /> {c.rating_avg} ({c.rating_count} {c.rating_count === 1 ? 'review' : 'reviews'} by professionals)</> : 'No reviews yet'}</small>
                  <small><MapPin size={12} /> {c.city || b.city}</small>
                  {c.needs && <small>Usually needs {c.needs}</small>}
                  {c.last_comment && <small className="q">“{c.last_comment}”</small>}
                </> : <small><MapPin size={12} /> {b.city}</small>}
                service={b.service_name} price={e ? `You earn ${money(e.pro_amount)}` : money(b.price)}
                when={`${dayText(b.scheduled_date)} • ${SLOT_TEXT[b.slot]}`}
                phone={b.customer_phone}
                actions={['assigned', 'in_progress'].includes(b.status) ? <>
                  {b.status === 'assigned' && <button className="solid" onClick={() => run('cs_start', { p_id: b.id }, 'Service started')}>Start service</button>}
                  <button className={b.status === 'in_progress' ? 'solid' : 'outline'} onClick={() => setPayFor(payFor === b.id ? null : b.id)}>Mark completed</button>
                  {b.status === 'assigned' && <button className="outline" onClick={() => window.confirm('Give this job back?') && run('cs_release', { p_id: b.id }, 'Job released')}>Release</button>}
                </> : null}
                extra={payFor === b.id ? <div className="cs-paybox"><span>How did the customer pay?</span><div><button onClick={() => done(b, 'cash')}>Cash</button><button onClick={() => done(b, 'upi')}>UPI</button></div></div> : null}
                details={<>
                  <p><MapPin size={14} /> {b.address}, {b.city}</p>
                  <p><Phone size={14} /> {b.customer_name} · <a href={`tel:${b.customer_phone.replace(/[^+\d]/g, '')}`}>{b.customer_phone}</a></p>
                  {b.notes && <p className="hs-note">“{b.notes}”</p>}
                  {e && <p className="cs-willearn small">Service price {money(e.price)} · You earn {money(e.pro_amount)} after {pctText(e.commission_pct)} Connections commission</p>}
                  {step === 5 && e && e.available_on && <p className="d-note">Your earnings become available for payout on {new Date(e.available_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.</p>}
                  {b.status === 'completed' && !b.verified_at && <p className="d-note">Waiting for the customer (or Connections) to confirm the service. Your earnings move forward once confirmed.</p>}
                  {b.status === 'completed' && (reviews[b.id]
                    ? <p className="d-note">You rated this client <Stars value={reviews[b.id].rating} /></p>
                    : <RateBox title="Rate this client" onSubmit={async (r, t) => { const { error } = await supabase.rpc('cs_review', { p_booking: b.id, p_rating: r, p_comment: t }); if (error) return fail(error); onToast('Review sent'); load(); return ''; }} />)}
                  {e && step >= 4 && <><Breakdown e={e} /><Track step={step} /></>}
                </>}
              />
            );
          })}
        </div>
      )}

      {(sub === 'open' || sub === 'mine') && (
        <section className="cs-grow">
          <Rocket size={28} />
          <div><b>Grow Your Business with Connections</b><small>Get more clients, manage your bookings and track your earnings all in one place.</small></div>
          <button onClick={() => setSub('pay')}>View Earnings <ArrowRight size={14} /></button>
        </section>
      )}

      {sub === 'pay' && <EarningsTab mine={mine} earn={earn} />}
      {sub === 'hist' && <PayoutsTab earn={earn} />}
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