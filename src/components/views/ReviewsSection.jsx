import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Avatar from '../Avatar.jsx';
import Stars from '../Stars.jsx';

function reviewError(error) {
  const m = (error && error.message) || '';
  if (/does not exist|schema cache|relation/i.test(m)) return 'Reviews are not set up yet. Run supabase/phase8_reviews.sql in the Supabase SQL Editor.';
  return m || 'Something went wrong.';
}

export default function ReviewsSection({ business, user, mine, onChanged }) {
  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false })
      .limit(50);
    setLoading(false);
    if (error) return setErr(reviewError(error));
    setErr('');
    setRows(data || []);
    const own = (data || []).find((r) => r.author_id === user.id);
    if (own) { setRating(own.rating); setComment(own.comment || ''); }
    const ids = [...new Set((data || []).map((r) => r.author_id))];
    if (ids.length) {
      const p = await supabase.from('profiles').select('id,full_name,avatar_url').in('id', ids);
      setPeople(Object.fromEntries((p.data || []).map((x) => [x.id, x])));
    }
  }, [business.id, user.id]);

  useEffect(() => { load(); }, [load]);

  const mineRow = rows.find((r) => r.author_id === user.id);

  const save = async (e) => {
    e.preventDefault();
    if (!rating) return setErr('Tap the stars to choose a rating.');
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('reviews').upsert(
      { business_id: business.id, author_id: user.id, rating, comment: comment.trim() || null },
      { onConflict: 'business_id,author_id' }
    );
    setBusy(false);
    if (error) return setErr(reviewError(error));
    await load();
    onChanged();
  };

  const remove = async () => {
    if (!window.confirm('Delete your review?')) return;
    await supabase.from('reviews').delete().eq('id', mineRow.id);
    setRating(0);
    setComment('');
    await load();
    onChanged();
  };

  return (
    <section className="d-reviews">
      <h3 className="d-h">Reviews</h3>
      <div className="d-rating-sum">
        <b>{business.rating_count ? Number(business.rating_avg).toFixed(1) : '–'}</b>
        <Stars value={Number(business.rating_avg)} size={18} />
        <small>{business.rating_count} review{business.rating_count === 1 ? '' : 's'}</small>
      </div>

      {err && <p className="msg error">{err}</p>}

      {!mine && (
        <form className="d-pform" onSubmit={save}>
          <h3>{mineRow ? 'Your review' : 'Rate this business'}</h3>
          <Stars value={rating} size={30} onChange={setRating} />
          <textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share your experience (optional)" />
          <div className="d-biz-actions">
            <button className="btn btn-primary d-small solid" disabled={busy}>{busy ? 'Saving…' : mineRow ? 'Update review' : 'Post review'}</button>
            {mineRow && <button type="button" className="btn btn-outline d-small" onClick={remove}>Delete</button>}
          </div>
        </form>
      )}

      <div className="d-list tight">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && <p className="d-sub">No reviews yet.</p>}
        {rows.map((r) => (
          <div className="d-card" key={r.id}>
            <Avatar url={people[r.author_id]?.avatar_url} name={people[r.author_id]?.full_name || 'Member'} />
            <div className="d-card-main">
              <b>{people[r.author_id]?.full_name || 'Member'}</b>
              <Stars value={r.rating} size={14} />
              {r.comment && <p>{r.comment}</p>}
              <small>{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
