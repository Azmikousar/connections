import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadImage } from '../../lib/upload';
import Avatar from '../Avatar';
import { Stars } from './CsReviews';
import { fail } from '../../lib/cs';

/* Client profile: what professionals see on your booking requests */
export default function CsClientProfile({ user, name, onToast }) {
  const [f, setF] = useState({ full_name: name || '', bio: '', city: '', address: '', needs: '' });
  const [avatar, setAvatar] = useState(null);
  const [stats, setStats] = useState({ jobs: 0, avg: null, n: 0 });
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    (async () => {
      const [p, c, j, r] = await Promise.all([
        supabase.from('profiles').select('full_name, avatar_url, bio').eq('id', user.id).maybeSingle(),
        supabase.from('cs_client_profiles').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('cs_bookings').select('id', { count: 'exact', head: true }).eq('customer_id', user.id).eq('status', 'completed'),
        supabase.from('cs_reviews').select('rating').eq('reviewee_id', user.id).eq('kind', 'pro_to_client'),
      ]);
      if (c.error) return setErr(fail(c.error));
      setF({ full_name: p.data?.full_name || name || '', bio: p.data?.bio || '', city: c.data?.city || '', address: c.data?.address || '', needs: c.data?.needs || '' });
      setAvatar(p.data?.avatar_url || null);
      const rs = r.data || [];
      setStats({ jobs: j.count || 0, n: rs.length, avg: rs.length ? Math.round((rs.reduce((s, x) => s + x.rating, 0) / rs.length) * 10) / 10 : null });
    })();
  }, [user.id, name]);

  const photo = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setErr('');
    try {
      const url = await uploadImage(user.id, 'avatar', file, 512);
      const { error } = await supabase.from('profiles').upsert({ id: user.id, avatar_url: url });
      if (error) throw error;
      setAvatar(url);
      onToast('Photo updated');
    } catch (x) { setErr(x.message || 'Could not upload the photo.'); }
    setPhotoBusy(false);
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const a = await supabase.from('profiles').upsert({ id: user.id, full_name: f.full_name.trim() || null, bio: f.bio.trim() || null });
    const b = await supabase.from('cs_client_profiles').upsert({ user_id: user.id, city: f.city.trim() || null, address: f.address.trim() || null, needs: f.needs.trim() || null, updated_at: new Date().toISOString() });
    setBusy(false);
    const bad = a.error || b.error;
    if (bad) setErr(fail(bad)); else onToast('Profile saved');
  };

  return (
    <div className="hs-page">
      <section className="cs-cp-head">
        <label className="cs-cp-photo" aria-label="Change photo">
          <Avatar url={avatar} name={f.full_name} big />
          <span><Camera size={14} /></span>
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={photo} disabled={photoBusy} />
        </label>
        <div>
          <b>{f.full_name || 'Your name'}</b>
          <small>{stats.jobs} {stats.jobs === 1 ? 'job' : 'jobs'} booked</small>
          <small>{stats.n ? <><Stars value={stats.avg} /> {stats.avg} ({stats.n})</> : 'No reviews from professionals yet'}</small>
        </div>
      </section>
      <p className="d-note">Professionals see your photo, name, city, about and reviews on your booking requests. Your phone number and full address stay hidden until a professional accepts.</p>
      <form className="hs-form" onSubmit={save}>
        <label className="d-field"><span>Full name</span><input value={f.full_name} onChange={set('full_name')} required maxLength={80} /></label>
        <label className="d-field"><span>About you</span><textarea rows={3} maxLength={300} value={f.bio} onChange={set('bio')} placeholder="A little about you" /></label>
        <label className="d-field"><span>City</span><input value={f.city} onChange={set('city')} maxLength={60} /></label>
        <label className="d-field"><span>Usual address (optional)</span><textarea rows={2} maxLength={300} value={f.address} onChange={set('address')} placeholder="Only shared with the professional you book" /></label>
        <label className="d-field"><span>Services you usually need</span><textarea rows={2} maxLength={400} value={f.needs} onChange={set('needs')} placeholder="e.g. Bridal makeup, home deep cleaning" /></label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
    </div>
  );
}