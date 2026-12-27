import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { money } from '../../lib/util';
import { fail, STEPS, stepOf, shortId, dateText, pctText } from '../../lib/cs';
import { Breakdown } from './CsEarnings';

/* Admin: commission settings, full financial breakdown and payout steps */
export default function CsPayouts({ books, earn, pros, reload, setErr, onToast }) {
  const [cfg, setCfg] = useState({ commission_pct: '20', hold_days: '2' });
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    supabase.from('cs_config').select('*').then(({ data, error }) => {
      if (error) return setErr(fail(error));
      const m = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
      setCfg((c) => ({ ...c, ...m }));
    });
  }, [setErr]);

  const saveCfg = async (key) => {
    const { error } = await supabase.rpc('cs_set_config', { p_key: key, p_value: Number(cfg[key]) });
    if (error) setErr(fail(error)); else { setErr(''); onToast('Saved. Applies to new bookings only.'); }
  };
  const act = async (fn, args, ok) => {
    const { error } = await supabase.rpc(fn, args);
    if (error) setErr(fail(error)); else { onToast(ok); reload(); }
  };
  const paid = (e) => {
    const ref = window.prompt('Transaction / reference ID of the payment you made');
    if (ref === null) return;
    act('cs_payout_paid', { p_id: e.booking_id, p_ref: ref }, 'Marked paid');
  };

  const bk = Object.fromEntries(books.map((b) => [b.id, b]));
  const proName = (id) => pros.find((p) => p.id === id)?.full_name || 'Professional';
  const rows = earn.filter((e) => bk[e.booking_id] && bk[e.booking_id].status === 'completed')
    .map((e) => ({ e, b: bk[e.booking_id], step: stepOf(bk[e.booking_id], e) }))
    .sort((x, y) => new Date(y.b.completed_at || 0) - new Date(x.b.completed_at || 0));
  const sum = (arr, f) => arr.reduce((s, x) => s + Number(f(x)), 0);
  const tiles = [
    ['Customer payments', sum(rows, (x) => x.e.price)],
    ['Connections commission', sum(rows, (x) => x.e.commission_amount)],
    ['Professional share', sum(rows, (x) => x.e.pro_amount)],
    ['Paid out', sum(rows.filter((x) => x.step === 8), (x) => x.e.pro_amount)],
    ['Available to pay now', sum(rows.filter((x) => x.step === 6 || x.step === 7), (x) => x.e.pro_amount)],
    ['Still pending', sum(rows.filter((x) => x.step === 4 || x.step === 5), (x) => x.e.pro_amount)],
  ];
  const FILTERS = [['all', 'All', () => true], ['verify', 'To verify', (x) => x.step === 4], ['pay', 'To pay', (x) => x.step === 6 || x.step === 7], ['paid', 'Paid', (x) => x.step === 8]];
  const shown = rows.filter(FILTERS.find((f) => f[0] === filter)[2]);

  return (
    <div className="hs-page">
      <h3 className="hs-h3">Commission settings</h3>
      <div className="hs-form">
        <div className="hs-two">
          <label className="d-field"><span>Connections commission (%)</span><input type="number" min="0" max="90" step="0.5" value={cfg.commission_pct} onChange={(e) => setCfg({ ...cfg, commission_pct: e.target.value })} /></label>
          <label className="d-field"><span>Payout hold (days)</span><input type="number" min="0" max="30" value={cfg.hold_days} onChange={(e) => setCfg({ ...cfg, hold_days: e.target.value })} /></label>
        </div>
        <div className="hs-acts left"><button className="solid" onClick={() => saveCfg('commission_pct')}>Save commission</button><button onClick={() => saveCfg('hold_days')}>Save hold days</button></div>
        <small className="d-note">Each booking keeps the commission % that applied when the professional accepted it. Changing it here never changes old bookings. Earnings become payable after the hold days that follow the customer’s confirmation.</small>
      </div>

      <h3 className="hs-h3">Financial summary (completed jobs)</h3>
      <div className="cs-earn small">{tiles.map(([l, v]) => <div key={l}><small>{l}</small><b>{money(v)}</b></div>)}</div>

      <div className="cs-sub four">{FILTERS.map(([id, l]) => <button key={id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{l}</button>)}</div>
      <div className="hs-list">
        {shown.length === 0 && <div className="d-empty"><Wallet size={22} /><p>Nothing here yet.</p></div>}
        {shown.map(({ e, b, step }) => (
          <article className="hs-bk" key={e.booking_id}>
            <div className="hs-bk-top"><b>{b.service_name}</b><span className={`hs-st ${step === 8 ? 's-completed' : 's-accepted'}`}>{STEPS[step]}</span></div>
            <p>{proName(e.pro_id)} · Booking {shortId(b.id)} · {dateText(b.completed_at)}</p>
            <p><small>Commission {pctText(e.commission_pct)}{e.state === 'pending' && e.available_on ? ` · payable from ${dateText(e.available_on)}` : ''}{e.reference ? ` · Ref ${e.reference}` : ''}</small></p>
            <Breakdown e={e} />
            <div className="hs-acts left">
              {step === 4 && <button className="solid" onClick={() => act('cs_verify', { p_id: b.id }, 'Service confirmed')}>Confirm service (admin)</button>}
              {step === 5 && <button onClick={() => act('cs_payout_release', { p_id: b.id }, 'Released for payout')}>Release now</button>}
              {step === 6 && <button onClick={() => act('cs_payout_processing', { p_id: b.id }, 'Marked processing')}>Mark processing</button>}
              {(step === 6 || step === 7) && <button className="solid" onClick={() => paid(e)}>Mark paid</button>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}