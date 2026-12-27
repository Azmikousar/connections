import { useState } from 'react';
import { ChevronDown, ChevronUp, Check, Wallet } from 'lucide-react';
import { money } from '../../lib/util';
import { STEPS, stepOf, shortId, dateText, pctText } from '../../lib/cs';

const sameDay = (a, b) => a.toDateString() === b.toDateString();

/* Description / Amount breakdown for one booking */
export function Breakdown({ e }) {
  return (
    <table className="cs-brk">
      <tbody>
        <tr><td>Customer service price</td><td>{money(e.price)}</td></tr>
        <tr><td>Connections commission ({pctText(e.commission_pct)})</td><td className="neg">-{money(e.commission_amount)}</td></tr>
        <tr className="tot"><td>Professional earnings ({pctText(100 - Number(e.commission_pct))})</td><td>{money(e.pro_amount)}</td></tr>
      </tbody>
    </table>
  );
}

/* The 9-step progress list */
export function Track({ step }) {
  return (
    <ol className="cs-track">
      {STEPS.map((l, i) => <li key={l} className={i < step ? 'done' : i === step ? 'now' : ''}><i>{i < step ? <Check size={11} /> : null}</i>{l}</li>)}
    </ol>
  );
}

export function EarningsTab({ mine, earn }) {
  const [openId, setOpenId] = useState(null);
  const eMap = Object.fromEntries((earn || []).map((e) => [e.booking_id, e]));
  const done = (mine || []).filter((b) => b.status === 'completed' && eMap[b.id])
    .map((b) => ({ b, e: eMap[b.id], step: stepOf(b, eMap[b.id]) }))
    .sort((x, y) => new Date(y.b.completed_at || 0) - new Date(x.b.completed_at || 0));
  const now = new Date();
  const sum = (arr, f = (x) => Number(x.e.pro_amount)) => arr.reduce((s, x) => s + f(x), 0);
  const at = (x) => (x.b.completed_at ? new Date(x.b.completed_at) : null);
  const cards = [
    ['Today’s earnings', sum(done.filter((x) => at(x) && sameDay(at(x), now))), 'jobs completed today'],
    ['This month', sum(done.filter((x) => at(x) && at(x).getMonth() === now.getMonth() && at(x).getFullYear() === now.getFullYear())), 'jobs completed this month'],
    ['Completed-job earnings', sum(done), 'all time'],
    ['Pending payouts', sum(done.filter((x) => x.step === 4 || x.step === 5)), 'awaiting confirmation or hold'],
    ['Available for payout', sum(done.filter((x) => x.step === 6)), 'ready to be paid'],
    ['Payout processing', sum(done.filter((x) => x.step === 7)), 'being paid now'],
    ['Total paid', sum(done.filter((x) => x.step === 8)), 'already received'],
    ['Connections commission', sum(done, (x) => Number(x.e.commission_amount)), 'deducted from these jobs'],
  ];
  return (
    <>
      <div className="cs-earn">{cards.map(([l, v, h]) => <div key={l}><small>{l}</small><b>{money(v)}</b><em>{h}</em></div>)}</div>
      <h3 className="hs-h3">Booking-wise earnings</h3>
      <div className="hs-list">
        {done.length === 0 && <div className="d-empty"><Wallet size={22} /><p>No completed jobs yet. Your earnings appear here after you complete a job.</p></div>}
        {done.map(({ b, e, step }) => (
          <article className="hs-bk" key={b.id}>
            <div className="hs-bk-top"><b>{b.service_name}</b><b className="hs-price">{money(e.pro_amount)}</b></div>
            <p><small>Booking {shortId(b.id)} · {dateText(b.completed_at)}</small></p>
            <div className="hs-bk-foot"><span className={`hs-st ${step === 8 ? 's-completed' : 's-accepted'}`}>{STEPS[step]}</span>
              <button className="cs-link" onClick={() => setOpenId(openId === b.id ? null : b.id)}>{openId === b.id ? 'Hide' : 'Details'} {openId === b.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button></div>
            {step === 5 && <p className="d-note">Available for payout from {dateText(e.available_on)}</p>}
            {openId === b.id && <><Breakdown e={e} /><Track step={step} /></>}
          </article>
        ))}
      </div>
    </>
  );
}

export function PayoutsTab({ earn }) {
  const rows = (earn || []).filter((e) => e.state === 'processing' || e.state === 'paid').sort((a, b) => new Date(b.paid_at || b.processing_at || 0) - new Date(a.paid_at || a.processing_at || 0));
  return (
    <div className="hs-list">
      {rows.length === 0 && <div className="d-empty"><Wallet size={22} /><p>No payouts yet. Paid and processing payouts appear here.</p></div>}
      {rows.map((e) => (
        <article className="hs-bk" key={e.booking_id}>
          <div className="hs-bk-top"><b>{e.service_name}</b><span className={`hs-st ${e.state === 'paid' ? 's-completed' : 's-accepted'}`}>{e.state === 'paid' ? 'Paid' : 'Processing'}</span></div>
          <table className="cs-brk plain">
            <tbody>
              <tr><td>Booking ID</td><td>{shortId(e.booking_id)}</td></tr>
              <tr><td>Customer payment</td><td>{money(e.price)}</td></tr>
              <tr><td>Your share</td><td><b>{money(e.pro_amount)}</b></td></tr>
              <tr><td>Payout date</td><td>{e.state === 'paid' ? dateText(e.paid_at) : '-'}</td></tr>
              <tr><td>Reference ID</td><td>{e.reference || '-'}</td></tr>
            </tbody>
          </table>
        </article>
      ))}
    </div>
  );
}