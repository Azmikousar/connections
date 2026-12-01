import { useCallback, useEffect, useState } from 'react';
import { FaInstagram, FaYoutube, FaLinkedinIn } from 'react-icons/fa';
import {
  LogOut, ShieldCheck, Lock, Bell, Eye, Download, Trash2, ChevronRight, Camera, MapPin, Link2,
  Pencil, Share2, Plus, Rows3, LayoutGrid, Heart, MessageCircle, Image as ImageIcon, X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadImage } from '../../lib/upload';
import { safeUrl } from '../../lib/util';
import Avatar from '../Avatar.jsx';

const ROWS = [
  { icon: Lock, label: 'Change password & two-factor' },
  { icon: Eye, label: 'Privacy controls' },
  { icon: Bell, label: 'Notification preferences' },
  { icon: ShieldCheck, label: 'Login history & devices' },
  { icon: Download, label: 'Download my data' },
  { icon: Trash2, label: 'Deactivate or delete account' },
];

const SOCIALS = [
  { k: 'instagram', label: 'Instagram', icon: FaInstagram, base: 'https://instagram.com/' },
  { k: 'youtube', label: 'YouTube', icon: FaYoutube, base: 'https://youtube.com/@' },
  { k: 'linkedin', label: 'LinkedIn', icon: FaLinkedinIn, base: 'https://linkedin.com/in/' },
];

// "@name" or "name" becomes a profile link; a full link is kept as long as it is a real web link
function socialUrl(base, v) {
  const t = (v || '').trim();
  if (!t) return null;
  if (/[./]/.test(t)) return safeUrl(t);
  return `${base}${encodeURIComponent(t.replace(/^@/, ''))}`;
}

const prettySite = (u) => u.replace(/^https?:\/\//i, '').replace(/\/$/, '');

function ago(iso) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const profileError = (error) =>
  /column .* does not exist|schema cache/i.test(error.message)
    ? 'The new profile fields are not set up yet. Run supabase/phase17_profile.sql in the Supabase SQL Editor.'
    : /relation .* does not exist/i.test(error.message)
      ? 'The profiles table is missing. Run supabase/schema.sql in the Supabase SQL Editor.'
      : error.message;

/* ---------- Edit form ---------- */
function EditForm({ user, profile, name, onCancel, onSaved }) {
  const [f, setF] = useState({
    full_name: profile?.full_name || user.user_metadata?.full_name || '',
    headline: profile?.headline || '',
    location: profile?.location || '',
    bio: profile?.bio || '',
    website: profile?.website || '',
    instagram: profile?.instagram || '',
    youtube: profile?.youtube || '',
    linkedin: profile?.linkedin || '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const changePhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setErr('');
    try {
      const url = await uploadImage(user.id, 'avatar', file, 512);
      const { error } = await supabase.from('profiles').upsert({ id: user.id, avatar_url: url });
      if (error) throw error;
      onSaved(false);
    } catch (ex) {
      setErr(ex.message || 'Could not upload the photo.');
    }
    setPhotoBusy(false);
  };

  const save = async (e) => {
    e.preventDefault();
    const site = f.website.trim();
    if (site && !safeUrl(site)) return setErr('Enter a valid website, for example www.mysite.com');
    for (const s of SOCIALS) {
      if (f[s.k].trim() && !socialUrl(s.base, f[s.k])) return setErr(`Check your ${s.label} link or username.`);
    }
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      full_name: f.full_name.trim(),
      headline: f.headline.trim() || null,
      location: f.location.trim() || null,
      bio: f.bio.trim() || null,
      website: site ? safeUrl(site) : null,
      instagram: f.instagram.trim() || null,
      youtube: f.youtube.trim() || null,
      linkedin: f.linkedin.trim() || null,
    });
    setBusy(false);
    if (error) return setErr(profileError(error));
    onSaved(true);
  };

  return (
    <form className="d-pform" onSubmit={save}>
      <div className="d-form-head">
        <h3>Edit profile</h3>
        <button type="button" className="d-icon" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      <label className={`d-avatar-edit d-me-editphoto ${photoBusy ? 'busy' : ''}`} title="Change photo">
        <Avatar url={profile?.avatar_url} name={name} big />
        <span className="d-avatar-cam"><Camera size={14} /></span>
        <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={changePhoto} disabled={photoBusy} />
      </label>
      <label className="d-field"><span>Full name</span>
        <input value={f.full_name} onChange={set('full_name')} placeholder="Your name" required maxLength={80} /></label>
      <label className="d-field"><span>Headline</span>
        <input value={f.headline} onChange={set('headline')} placeholder="e.g. Engineer · App developer" maxLength={80} /></label>
      <label className="d-field"><span>Location</span>
        <input value={f.location} onChange={set('location')} placeholder="e.g. Bengaluru" maxLength={60} /></label>
      <label className="d-field"><span>Bio</span>
        <textarea rows={3} value={f.bio} onChange={set('bio')} placeholder="Tell people what you do…" maxLength={300} /></label>
      <label className="d-field"><span>Website</span>
        <input value={f.website} onChange={set('website')} placeholder="www.example.com" maxLength={200} /></label>
      {SOCIALS.map((s) => (
        <label className="d-field" key={s.k}><span>{s.label} (username or link)</span>
          <input value={f[s.k]} onChange={set(s.k)} placeholder="@username" maxLength={200} /></label>
      ))}
      {err && <p className="msg error">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </form>
  );
}

/* ---------- Main ---------- */
export default function ProfileView({ user, profile, name, completion, onSaved, onSoon, go, onToast }) {
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('feed');
  const [posts, setPosts] = useState(null);
  const [err, setErr] = useState('');

  const loadPosts = useCallback(async () => {
    const { data, error } = await supabase
      .from('posts')
      .select('id,body,image_url,like_count,comment_count,created_at')
      .eq('author_id', user.id)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) setErr(/does not exist|schema cache/i.test(error.message) ? 'Posts are not set up yet. Run supabase/phase5_feed.sql.' : error.message);
    else { setErr(''); setPosts(data || []); }
  }, [user.id]);
  useEffect(() => { loadPosts(); }, [loadPosts]);

  const likes = (posts || []).reduce((s, p) => s + (p.like_count || 0), 0);
  const comments = (posts || []).reduce((s, p) => s + (p.comment_count || 0), 0);

  const share = async () => {
    const link = profile?.referral_code ? `${window.location.origin}/?ref=${profile.referral_code}` : window.location.origin;
    const text = `${name} is on Connections. Join me: ${link}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Connections', text, url: link });
      else { await navigator.clipboard.writeText(link); onToast('Link copied'); }
    } catch (e) {
      if (e && e.name !== 'AbortError') onToast(link);
    }
  };

  const removePost = async (p) => {
    if (!window.confirm('Delete this post?')) return;
    await supabase.from('posts').delete().eq('id', p.id);
    loadPosts();
  };

  const site = profile?.website ? safeUrl(profile.website) : null;
  const socials = SOCIALS.map((s) => ({ ...s, url: socialUrl(s.base, profile?.[s.k]) })).filter((s) => s.url);

  return (
    <div className="d-me">
      <div className="d-me-top">
        <h2 className="d-title">My profile</h2>
        <button className="btn btn-primary d-small solid" onClick={() => go('feed', { compose: true })}><Plus size={16} /> New post</button>
      </div>

      {editing ? (
        <EditForm
          user={user}
          profile={profile}
          name={name}
          onCancel={() => setEditing(false)}
          onSaved={(close) => { onSaved(); if (close) { setEditing(false); onToast('Profile saved'); } }}
        />
      ) : (
        <section className="d-me-card">
          <div className="d-me-head">
            <span className="d-me-ring"><Avatar url={profile?.avatar_url} name={name} big /></span>
            <div className="d-me-stats">
              <div className="d-me-stat"><b>{posts ? posts.length : '–'}</b><span>Posts</span></div>
              <div className="d-me-stat"><b>{posts ? likes : '–'}</b><span>Likes</span></div>
              <div className="d-me-stat"><b>{posts ? comments : '–'}</b><span>Comments</span></div>
            </div>
          </div>

          <h2 className="d-me-name">{name}</h2>
          {profile?.headline && <p className="d-me-headline">{profile.headline}</p>}
          {profile?.location && <p className="d-me-loc"><MapPin size={15} /> {profile.location}</p>}
          {profile?.bio && <p className="d-me-bio">{profile.bio}</p>}
          {site && <a className="d-me-site" href={site} target="_blank" rel="noopener noreferrer"><Link2 size={15} /> {prettySite(site)}</a>}
          {socials.length > 0 && (
            <div className="d-me-socials">
              {socials.map(({ k, label, icon: Icon, url }) => (
                <a key={k} className="d-me-social" href={url} target="_blank" rel="noopener noreferrer"><Icon size={15} /> {label}</a>
              ))}
            </div>
          )}

          {completion < 100 && (
            <div className="d-me-complete">
              <div className="d-progress dark"><span style={{ width: `${completion}%` }} /></div>
              <small>Profile {completion}% complete. Add a headline, location, bio and photo.</small>
            </div>
          )}

          <div className="d-me-actions">
            <button className="btn btn-outline" onClick={() => setEditing(true)}><Pencil size={16} /> Edit profile</button>
            <button className="btn btn-outline" onClick={share}><Share2 size={16} /> Share profile</button>
          </div>
        </section>
      )}

      {!editing && (
        <>
          <div className="d-me-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'feed'} className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}><Rows3 size={16} /> Feed</button>
            <button role="tab" aria-selected={tab === 'grid'} className={tab === 'grid' ? 'on' : ''} onClick={() => setTab('grid')}><LayoutGrid size={16} /> Grid</button>
          </div>

          {err && <p className="msg error">{err}</p>}
          {!posts && !err && <p className="d-sub">Loading…</p>}
          {posts && posts.length === 0 && (
            <div className="d-empty"><ImageIcon size={22} /><p>No posts yet. Share your first update.</p>
              <button className="btn btn-primary d-small solid" onClick={() => go('feed', { compose: true })}>Create a post</button></div>
          )}

          {posts && tab === 'feed' && posts.map((p) => (
            <article className="d-me-post" key={p.id}>
              <header>
                <Avatar url={profile?.avatar_url} name={name} />
                <div><b>{name}</b><small>{ago(p.created_at)}</small></div>
                <button className="d-icon" onClick={() => removePost(p)} aria-label="Delete post"><Trash2 size={16} /></button>
              </header>
              {p.body && <p>{p.body}</p>}
              {p.image_url && <img src={p.image_url} alt="" loading="lazy" />}
              <footer><span><Heart size={15} /> {p.like_count || 0}</span><span><MessageCircle size={15} /> {p.comment_count || 0}</span></footer>
            </article>
          ))}

          {posts && tab === 'grid' && posts.length > 0 && (
            <div className="d-me-grid">
              {posts.map((p) => (
                <button key={p.id} className="d-me-tile" onClick={() => setTab('feed')} aria-label="Open post">
                  {p.image_url ? <img src={p.image_url} alt="" loading="lazy" /> : <span>{p.body}</span>}
                </button>
              ))}
            </div>
          )}

          <section className="d-rows">
            <h3>Account & privacy</h3>
            {ROWS.map(({ icon: Icon, label }) => (
              <button key={label} className="d-row" onClick={() => onSoon(label)}>
                <Icon size={20} />
                <span>{label}</span>
                <ChevronRight size={18} />
              </button>
            ))}
            <button className="d-row out" onClick={() => supabase.auth.signOut()}>
              <LogOut size={20} />
              <span>Sign out</span>
            </button>
          </section>
        </>
      )}
    </div>
  );
}
