import { useCallback, useEffect, useState } from 'react';
import { Crown, Check, Clock, X, Printer, Gift, Star, ArrowRight, ChevronRight, Headphones, BarChart3, Rocket, Briefcase, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { setupError, money } from '../../lib/util';

const fail = (e) => setupError(e, 'Membership', 'phase14_membership.sql');
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const MONTHS = [[1, '1 month'], [3, '3 months'], [12, '12 months']];

function Invoice({ p, planName, onClose }) {
  return (
    <div className="d-overlay center" onClick={onClose}>
      <div className="d-sheet form d-receipt" onClick={(e) => e.stopPropagation()}>
        <div className="d-sheet-head">
          <h3>Membership invoice</h3>
          <button className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="d-rc-row"><span>Number</span><b>MP-{p.id.slice(0, 8).toUpperCase()}</b></div>
        <div className="d-rc-row"><span>Date</span><b>{day(p.created_at)}</b></div>
        <div className="d-rc-row"><span>Plan</span><b>{planName}</b></div>
        <div className="d-rc-row"><span>Period</span><b>{day(p.period_start)} – {day(p.period_end)}</b></div>
        <hr />
        <div className="d-rc-row total"><span>Amount</span><b>{money(p.amount)}</b></div>
        <div className="d-rc-row"><span>Paid with</span><b>{p.method === 'credits' ? 'Reward credits' : 'Direct payment'}</b></div>
        <button className="btn btn-primary" onClick={() => window.print()}><Printer size={16} /> Print / save as PDF</button>
      </div>
    </div>
  );
}

function RequestModal({ plan, months, onClose, onDone }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc('request_membership', { p_plan: plan.id, p_months: months, p_note: note.trim() || null });
    setBusy(false);
    if (error) setErr(fail(error));
    else onDone();
  };
  return (
    <div className="d-overlay center" onClick={onClose}>
      <form className="d-sheet form" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="d-sheet-head">
          <h3>Request activation</h3>
          <button type="button" className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="d-sub">{plan.name} · {months} month{months > 1 ? 's' : ''} · {money(plan.price_month * months)}</p>
        <p className="d-note">Pay the Connections team directly (UPI or bank transfer). Once they receive it, your plan is activated and the invoice appears here.</p>
        <label className="d-field"><span>How should the team reach you?</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Phone number or email" /></label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
      </form>
    </div>
  );
}

export default function MembershipView({ user, go, onToast }) {
  const [tab, setTab] = useState('plans');
  const [plans, setPlans] = useState([]);
  const [mem, setMem] = useState(null);
  const [pays, setPays] = useState([]);
  const [reqs, setReqs] = useState([]);
  const [credits, setCredits] = useState(0);
  const [months, setMonths] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [invoice, setInvoice] = useState(null);
  const [asking, setAsking] = useState(null);

  const load = useCallback(async () => {
    const [pl, m, py, rq, w] = await Promise.all([
      supabase.from('membership_plans').select('*').order('sort'),
      supabase.from('memberships').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('membership_payments').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('membership_requests').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5),
      supabase.from('wallet_transactions').select('amount').eq('user_id', user.id),
    ]);
    setLoading(false);
    const bad = [pl, m, py, rq].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setPlans(pl.data || []);
    setMem(m.data || null);
    setPays(py.data || []);
    setReqs(rq.data || []);
    setCredits((w.data || []).reduce((s, x) => s + Number(x.amount), 0));
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  const active = mem && new Date(mem.expires_at) > new Date();
  const currentId = active ? mem.plan : 'free';
  const current = plans.find((p) => p.id === currentId);
  const pending = reqs.find((r) => r.status === 'pending');

  const buy = async (plan) => {
    const cost = plan.price_month * months;
    const switching = active && mem.plan !== plan.id;
    const msg = `${active && mem.plan === plan.id ? 'Renew' : 'Start'} ${plan.name} for ${months} month${months > 1 ? 's' : ''} using ₹${cost} of your credits?${switching ? '\n\nThis replaces your current plan right away; unused time on it is not refunded.' : ''}`;
    if (!window.confirm(msg)) return;
    setBusy(plan.id);
    setErr('');
    const { error } = await supabase.rpc('subscribe_with_credits', { p_plan: plan.id, p_months: months });
    setBusy('');
    if (error) return setErr(fail(error));
    onToast(`${plan.name} is active`);
    load();
  };

  const cancel = async () => {
    if (!window.confirm('Cancel your membership now? You go back to the Free plan immediately and unused time is not refunded.')) return;
    const { error } = await supabase.rpc('cancel_membership');
    if (error) return setErr(fail(error));
    onToast('Membership cancelled');
    load();
  };

  const ICON = { prime: Crown, pro: ShieldCheck, business_pro: ShieldCheck };
  const planArt = (id) => (id === 'prime' ? <Rocket size={44} /> : <Briefcase size={44} />);

  return (
    <div className="dk mp">
      <section className="dk-hero">
        <div>
          <h1><Crown size={26} className="gold" /> Membership</h1>
          <p>Unlock more opportunities, grow your business faster.</p>
        </div>
        <svg viewBox="0 0 150 110" className="dk-art" aria-hidden="true">
          <ellipse cx="78" cy="84" rx="62" ry="16" fill="none" stroke="#a78bfa" strokeWidth="2" />
          <path d="M34 82l-6-50 28 24 22-38 22 38 28-24-6 50z" fill="#b79cfb" /><path d="M34 82l-6-50 28 24 22-38v64z" fill="#9a73f7" />
          <rect x="34" y="82" width="88" height="10" rx="4" fill="#7c3aed" />
          <circle cx="28" cy="30" r="6" fill="#ddd0ff" /><circle cx="78" cy="14" r="6" fill="#ddd0ff" /><circle cx="128" cy="30" r="6" fill="#ddd0ff" />
        </svg>
      </section>
      {err && <p className="msg error">{err}</p>}
      {loading && <p className="d-sub">Loading…</p>}

      {!loading && !err && current && (
        <>
          {pending ? (
            <div className="mp-note"><Star size={26} fill="currentColor" /><p>Your request for {plans.find((p) => p.id === pending.plan)?.name} is waiting for the team to activate it.</p></div>
          ) : (
            <div className="mp-note"><Crown size={26} /><p><b>{current.name} plan</b><br />{active ? `Active until ${day(mem.expires_at)}` : 'You are on the Free plan.'}</p>{active && <button onClick={cancel}>Cancel</button>}</div>
          )}
          <p className="mp-credits"><Gift size={15} /> Reward credits: <b>₹{credits.toLocaleString('en-IN')}</b> · <button className="d-link" onClick={() => go('referrals')}>earn more</button></p>
        </>
      )}

      {!loading && !err && (
        <>
          <div className="mp-tabs" role="tablist">
            {[['plans', 'Plans'], ['history', 'Payment history']].map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>

          {tab === 'plans' && (
            <>
              <div className="mp-months">
                {MONTHS.map(([m, label]) => <button key={m} className={months === m ? 'on' : ''} onClick={() => setMonths(m)}>{label}</button>)}
              </div>
              <div className="mp-plans">
                {plans.map((p, idx) => {
                  const isCur = p.id === currentId;
                  const cost = p.price_month * months;
                  const Ic = ICON[p.id] || Crown;
                  const free = p.price_month === 0;
                  return (
                    <article className={`mp-plan ${isCur ? 'cur' : ''} ${free ? 'free' : ''}`} key={p.id}>
                      {idx === 1 && !free && <span className="mp-pop">Popular</span>}
                      <div className="mp-left">
                        <div className="mp-title"><span className="mp-badge"><Ic size={24} /></span><div><h3>{p.name}</h3><p className="mp-price">{free ? 'Free' : <>{money(p.price_month)}<small> / month</small></>}</p></div></div>
                        <ul>
                          {p.features.map((f) => <li key={f}><Check size={13} /> {f}</li>)}
                          {p.coming.map((f) => <li key={f} className="soon"><Clock size={13} /> {f} · soon</li>)}
                        </ul>
                      </div>
                      <div className="mp-right">
                        {!free && <><span className="mp-art">{planArt(p.id)}</span><b>{idx === 1 ? 'Go Prime, Grow Bigger' : 'For Growing Businesses'}</b></>}
                        {free ? (
                          <button className="mp-btn ghost" disabled>{isCur ? 'Current plan' : 'Included'}</button>
                        ) : (
                          <>
                            <button className="mp-btn" disabled={!!busy || credits < cost} onClick={() => buy(p)}>
                              {busy === p.id ? 'Working…' : <>{isCur ? 'Renew' : 'Upgrade'} · {money(cost)} <ArrowRight size={14} /></>}
                            </button>
                            {credits < cost && <small>Need {money(cost - credits)} more credits</small>}
                            <button className="mp-btn ghost" disabled={!!pending} onClick={() => setAsking(p)}>Pay directly instead</button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="mp-foot"><Gift size={30} /><p><b>Invest in your growth today!</b><br />Choose the plan that fits your business needs.</p><ChevronRight size={20} /></div>
              <p className="d-note">Plans are prepaid, with no automatic renewal. Online payment by card or UPI is coming soon.</p>
            </>
          )}

          {tab === 'history' && (
            <div className="d-list">
              {pays.length === 0 && <div className="d-empty"><Crown size={22} /><p>No membership payments yet.</p></div>}
              {pays.map((p) => (
                <div className="d-card" key={p.id}>
                  <div className="d-card-main">
                    <b>{plans.find((x) => x.id === p.plan)?.name || p.plan} · {p.months} month{p.months > 1 ? 's' : ''}</b>
                    <small>{money(p.amount)} · {p.method === 'credits' ? 'credits' : 'direct'} · {day(p.created_at)}</small>
                  </div>
                  <div className="d-card-actions"><button className="btn btn-outline d-small" onClick={() => setInvoice(p)}>Invoice</button></div>
                </div>
              ))}
              {reqs.length > 0 && <h3 className="d-h">Activation requests</h3>}
              {reqs.map((r) => (
                <div className="d-card" key={r.id}>
                  <div className="d-card-main"><b>{plans.find((x) => x.id === r.plan)?.name} · {r.months} month{r.months > 1 ? 's' : ''}</b><small>{day(r.created_at)}</small></div>
                  <span className={`d-status pr-${r.status === 'approved' ? 'accepted' : r.status === 'rejected' ? 'declined' : 'pending'}`}>{r.status}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {invoice && <Invoice p={invoice} planName={plans.find((x) => x.id === invoice.plan)?.name || invoice.plan} onClose={() => setInvoice(null)} />}
      {asking && <RequestModal plan={asking} months={months} onClose={() => setAsking(null)} onDone={() => { setAsking(null); onToast('Request sent'); load(); }} />}
    </div>
  );
}
