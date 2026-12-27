import { useState } from 'react';
import { Star } from 'lucide-react';
import Avatar from '../Avatar';

export function Stars({ value, size = 13 }) {
  const v = Math.round(Number(value) || 0);
  return <span className="cs-stars" aria-label={`${v} out of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= v ? 'on' : ''} />)}</span>;
}

/* Client profile card shown to professionals */
export function ClientCard({ c }) {
  if (!c) return null;
  const since = c.member_since ? new Date(c.member_since).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : null;
  return (
    <div className="cs-client">
      <div className="cs-client-top">
        <Avatar url={c.avatar_url} name={c.client_name || ''} />
        <div>
          <b>{c.client_name}</b>
          <small>{since ? `Member since ${since} · ` : ''}{c.jobs_done} {c.jobs_done === 1 ? 'job' : 'jobs'} booked</small>
          <small>{c.rating_count > 0 ? <><Stars value={c.rating_avg} /> {c.rating_avg} ({c.rating_count} {c.rating_count === 1 ? 'review' : 'reviews'} by professionals)</> : 'No reviews yet'}</small>
        </div>
      </div>
      {c.bio && <p className="cs-client-bio">{c.bio}</p>}
      {c.city && <small className="cs-client-meta">📍 {c.city}</small>}
      {c.needs && <small className="cs-client-meta">Usually needs: {c.needs}</small>}
      {c.last_comment && <p className="cs-client-rev">“{c.last_comment}”</p>}
    </div>
  );
}

/* Star picker + comment. onSubmit(rating, comment) must return an error text or '' */
export function RateBox({ title, onSubmit }) {
  const [r, setR] = useState(0);
  const [t, setT] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async () => {
    if (!r) return setErr('Tap the stars to rate.');
    setBusy(true);
    const m = await onSubmit(r, t.trim());
    setBusy(false);
    if (m) setErr(m);
  };
  return (
    <div className="cs-rate">
      <b>{title}</b>
      <div className="cs-rate-stars">{[1, 2, 3, 4, 5].map((i) => <button type="button" key={i} onClick={() => setR(i)} aria-label={`${i} star`}><Star size={24} className={i <= r ? 'on' : ''} /></button>)}</div>
      <textarea rows={2} maxLength={400} value={t} onChange={(e) => setT(e.target.value)} placeholder="Write a short review (optional)" />
      {err && <p className="msg error">{err}</p>}
      <button className="hs-acts-solid" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Submit review'}</button>
    </div>
  );
}