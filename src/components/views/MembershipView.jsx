import { useCallback, useEffect, useState } from 'react';
import { Crown, Check, Clock, X, Printer, Gift } from 'lucide-react';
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

  return (
    <div>
      <h2 className="d-title">Membership</h2>
      <p className="d-sub">Free, Prime and Business Pro plans.</p>
      {err && <p className="msg error">{err}</p>}
      {loading && <p className="d-sub">Loading…</p>}

      {!loading && !err && current && (
        <section className="d-pform d-curplan">
          <div className="d-form-head">
            <h3><Crown size={18} /> {current.name} plan</h3>
            {active && <button className="btn btn-outline d-small" onClick={cancel}>Cancel</button>}
          </div>
          <p className="d-sub">{active ? `Active until ${day(mem.expires_at)}` : 'You are on the Free plan.'}</p>
          <p className="d-sub">Reward credits: <b>₹{credits.toLocaleString('en-IN')}</b> · <button className="d-link" onClick={() => go('referrals')}>earn more</button></p>
          {pending && <p className="msg info"><Clock size={14} /> Your request for {plans.find((p) => p.id === pending.plan)?.name} is waiting for the team to activate it.</p>}
        </section>
      )}

      {!loading && !err && (
        <>
          <div className="d-tabsbar" role="tablist">
            {[['plans', 'Plans'], ['history', 'Payment history']].map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>

          {tab === 'plans' && (
            <>
              <div className="d-chips">
                {MONTHS.map(([m, label]) => <button key={m} className={`d-chip ${months === m ? 'on' : ''}`} onClick={() => setMonths(m)}>{label}</button>)}
              </div>
              <div className="d-plans">
                {plans.map((p) => {
                  const isCur = p.id === currentId;
                  const cost = p.price_month * months;
                  return (
                    <div className={`d-plan ${isCur ? 'cur' : ''}`} key={p.id}>
                      <h3>{p.name}</h3>
                      <p className="d-plan-price">{p.price_month > 0 ? <>{money(p.price_month)}<small> / month</small></> : 'Free'}</p>
                      <ul>
                        {p.features.map((f) => <li key={f}><Check size={15} /> {f}</li>)}
                        {p.coming.map((f) => <li key={f} className="soon"><Clock size={15} /> {f} · soon</li>)}
                      </ul>
                      {p.price_month === 0 ? (
                        <button className="btn btn-outline" disabled>{isCur ? 'Current plan' : 'Included'}</button>
                      ) : (
                        <>
                          <button className="btn btn-primary" disabled={!!busy || credits < cost} onClick={() => buy(p)}>
                            {busy === p.id ? 'Working…' : `${isCur ? 'Renew' : 'Upgrade'} · ${money(cost)} credits`}
                          </button>
                          {credits < cost && <small className="d-note">You need {money(cost - credits)} more credits.</small>}
                          <button className="btn btn-outline" disabled={!!pending} onClick={() => setAsking(p)}>Pay directly instead</button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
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
