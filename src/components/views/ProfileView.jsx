import { useCallback, useEffect, useRef, useState } from 'react';
import { FaInstagram, FaYoutube, FaLinkedinIn } from 'react-icons/fa';
import {
  Camera, MapPin, Link2, Pencil, Share2, Plus, Heart, MessageCircle, Image as ImageIcon, X, Trash2, Play, Menu,
  Repeat2, LayoutGrid, Film, CircleDot, ArrowLeft, Briefcase, BadgeCheck, Video,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadImage, uploadVideo, isVideoFile } from '../../lib/upload';
import { AddStory } from '../Stories.jsx';
import { safeUrl } from '../../lib/util';
import Avatar from '../Avatar.jsx';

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
  /username/i.test(error.message) && /column|schema cache/i.test(error.message)
    ? 'Usernames are not set up yet. Run supabase/phase19_username_reposts.sql in the Supabase SQL Editor.'
    : /column .* does not exist|schema cache/i.test(error.message)
    ? 'The new profile fields are not set up yet. Run supabase/phase17_profile.sql in the Supabase SQL Editor.'
    : /relation .* does not exist/i.test(error.message)
      ? 'The profiles table is missing. Run supabase/schema.sql in the Supabase SQL Editor.'
      : error.message;

/* ---------- Edit form ---------- */
function EditForm({ user, profile, name, onCancel, onSaved }) {
  const [f, setF] = useState({
    username: profile?.username || '',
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
    const uname = f.username.trim().replace(/^@/, '').toLowerCase();
    if (uname && !/^[a-z0-9._]{3,30}$/.test(uname)) return setErr('Username: 3–30 characters, letters, numbers, dots and underscores only.');
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      ...(uname ? { username: uname } : {}),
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
    if (error) return setErr(/profiles_username_key|duplicate key/i.test(error.message) ? 'That username is taken. Try another.' : profileError(error));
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
      <label className="d-field"><span>Username</span>
        <input value={f.username} onChange={set('username')} placeholder="@yourname" maxLength={31} autoCapitalize="none" autoCorrect="off" /></label>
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

/* ---------- Create post (photo / video) ---------- */
function CreatePost({ user, onClose, onDone, onToast }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const post = async () => {
    setBusy(true);
    setErr('');
    try {
      const vid = isVideoFile(file);
      const image_url = file && !vid ? await uploadImage(user.id, 'post', file, 1280) : null;
      const video_url = file && vid ? await uploadVideo(user.id, 'post', file) : null;
      const { error } = await supabase.from('posts').insert({ author_id: user.id, body: text.trim() || null, image_url, video_url });
      if (error) throw error;
      onToast('Posted');
      onDone();
      onClose();
    } catch (e) {
      setErr(/video_url|schema cache/i.test(e.message || '') ? 'Video posts are not set up yet. Run supabase/phase18_stories_video.sql in the Supabase SQL Editor.' : (e.message || 'Could not post.'));
    }
    setBusy(false);
  };

  return (
    <div className="d-overlay center" onClick={onClose}>
      <div className="d-sheet form" onClick={(e) => e.stopPropagation()}>
        <div className="d-sheet-head">
          <h3>New post</h3>
          <button className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <label className="d-story-pick">
          {preview ? (isVideoFile(file) ? <video src={preview} controls playsInline muted /> : <img src={preview} alt="" />)
            : <span><ImageIcon size={22} /> Choose a photo or video</span>}
          <input type="file" hidden accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
            onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) setFile(f); e.target.value = ''; }} />
        </label>
        <label className="d-field"><span>Caption</span>
          <textarea rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a caption…" /></label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy || (!file && !text.trim())} onClick={post}>{busy ? 'Posting…' : 'Share'}</button>
      </div>
    </div>
  );
}

/* ---------- Posts, back to back (scroll up and down) ---------- */
function PostsScroller({ posts, startId, me, profile, name, onClose, onDelete }) {
  const startRef = useRef(null);
  useEffect(() => { if (startRef.current) startRef.current.scrollIntoView({ block: 'start' }); }, []);
  const [authors, setAuthors] = useState({});
  useEffect(() => {
    const ids = [...new Set(posts.map((p) => p.author_id).filter((id) => id && id !== me))];
    if (!ids.length) return;
    (async () => {
      let r = await supabase.from('profiles').select('id,full_name,avatar_url,username').in('id', ids);
      if (r.error) r = await supabase.from('profiles').select('id,full_name,avatar_url').in('id', ids);
      const m = {};
      (r.data || []).forEach((x) => { m[x.id] = x; });
      setAuthors(m);
    })();
  }, [posts, me]);

  return (
    <div className="d-pscroll" role="dialog" aria-label="Posts">
      <div className="d-pscroll-bar">
        <button className="d-me-barbtn" onClick={onClose} aria-label="Back"><ArrowLeft size={24} /></button>
        <b>Posts</b>
        <span style={{ width: 36 }} />
      </div>
      <div className="d-pscroll-list">
        {posts.map((p) => {
          const mine = p.author_id === me || !p.author_id;
          const who = mine ? { full_name: name, avatar_url: profile?.avatar_url, username: profile?.username } : authors[p.author_id] || {};
          const handle = who.username || who.full_name || 'Member';
          return (
            <article className="d-pcard2" key={p.id} ref={p.id === startId ? startRef : null}>
              <header>
                <Avatar url={who.avatar_url} name={who.full_name || 'Member'} />
                <div className="d-pcard2-who"><b>{handle}</b><small>{ago(p.created_at)}</small></div>
                {mine && <button className="d-icon" onClick={() => onDelete(p)} aria-label="Delete post"><Trash2 size={17} /></button>}
              </header>
              {p.image_url && <img src={p.image_url} alt="" loading="lazy" />}
              {p.video_url && <video src={p.video_url} controls playsInline preload="metadata" />}
              <div className="d-pcard2-acts">
                <span><Heart size={21} /> {p.like_count || 0}</span>
                <span><MessageCircle size={20} /> {p.comment_count || 0}</span>
                <span><Repeat2 size={22} /> {p.repost_count || 0}</span>
              </div>
              {p.body && <p className="d-post-cap"><b>{handle}</b> {p.body}</p>}
            </article>
          );
        })}
      </div>
    </div>
  );
}

const COLS = 'id,author_id,body,image_url,video_url,like_count,comment_count,repost_count,created_at';

function Grid({ posts, onOpen, empty }) {
  if (!posts) return <p className="d-sub">Loading…</p>;
  if (posts.length === 0) return <div className="d-empty"><ImageIcon size={22} /><p>{empty}</p></div>;
  return (
    <div className="d-me-grid">
      {posts.map((p) => (
        <button key={p.id} className="d-me-tile" onClick={() => onOpen(p)} aria-label="Open post">
          {p.image_url ? <img src={p.image_url} alt="" loading="lazy" />
            : p.video_url ? <video src={`${p.video_url}#t=0.1`} preload="metadata" muted playsInline />
              : <span>{p.body}</span>}
          {p.video_url && <em className="d-me-play"><Play size={13} fill="currentColor" /></em>}
        </button>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
export default function ProfileView({ user, profile, name, completion, onSaved, go, onToast, intent }) {
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('posts');
  const [posts, setPosts] = useState(null);
  const [reposts, setReposts] = useState(null);
  const [conns, setConns] = useState(null);
  const [view, setView] = useState(null);
  const [menu, setMenu] = useState(!!(intent && intent.create));
  const [creating, setCreating] = useState(false);
  const [storying, setStorying] = useState(false);
  const [err, setErr] = useState('');
  const [verified, setVerified] = useState(false);

  const q = async (cols) =>
    supabase.from('posts').select(cols).eq('author_id', user.id).order('created_at', { ascending: false }).limit(200);

  const loadPosts = useCallback(async () => {
    let r = await q(COLS);
    if (r.error && /video_url|repost_count/i.test(r.error.message)) r = await q('id,author_id,body,image_url,like_count,comment_count,created_at');
    if (r.error) setErr(/does not exist|schema cache/i.test(r.error.message) ? 'Posts are not set up yet. Run supabase/phase5_feed.sql.' : r.error.message);
    else { setErr(''); setPosts(r.data || []); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const loadReposts = useCallback(async () => {
    const r = await supabase.from('post_reposts').select('post_id,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100);
    if (r.error || !r.data.length) return setReposts([]);
    const ids = r.data.map((x) => x.post_id);
    const pp = await supabase.from('posts').select(COLS).in('id', ids);
    const by = new Map((pp.data || []).map((x) => [x.id, x]));
    setReposts(ids.map((id) => by.get(id)).filter(Boolean));
  }, [user.id]);

  const loadConns = useCallback(async () => {
    const r = await supabase.from('connections').select('id', { count: 'exact', head: true })
      .eq('status', 'accepted').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
    setConns(r.error ? 0 : r.count || 0);
  }, [user.id]);

  useEffect(() => { loadPosts(); loadReposts(); loadConns(); }, [loadPosts, loadReposts, loadConns]);

  useEffect(() => {
    supabase.from('businesses').select('id', { head: true, count: 'exact' }).eq('owner_id', user.id).eq('verified', true)
      .then((r) => setVerified(!r.error && (r.count || 0) > 0));
  }, [user.id]);

  const likes = (posts || []).reduce((s, p) => s + (p.like_count || 0), 0);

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
    setView(null);
    loadPosts();
    loadReposts();
  };

  const site = profile?.website ? safeUrl(profile.website) : null;
  const socials = SOCIALS.map((s) => ({ ...s, url: socialUrl(s.base, profile?.[s.k]) })).filter((s) => s.url);
  const handle = profile?.username ? `@${profile.username}` : '@set-username';

  const reels = (posts || []).filter((p) => p.video_url);
  const shown = tab === 'posts' ? (err ? [] : posts) : tab === 'reels' ? (posts ? reels : null) : reposts;
  const emptyMsg = tab === 'posts' ? 'No posts yet. Tap + to share a photo or video.'
    : tab === 'reels' ? 'Videos you post show up here.' : 'Posts you repost from the feed show up here.';

  return (
    <div className="d-me">
      <div className="pf-brand"><h1>PERSONA</h1><p>MORE THAN A PROFILE. IT'S YOU.</p></div>

      {editing ? (
        <EditForm
          user={user}
          profile={profile}
          name={name}
          onCancel={() => setEditing(false)}
          onSaved={(close) => { onSaved(); if (close) { setEditing(false); onToast('Profile saved'); } }}
        />
      ) : (
        <section className="d-me-card pf-card">
          <div className="pf-corner">
            <button onClick={() => setMenu(true)} aria-label="Create"><Plus size={16} /></button>
            <button onClick={() => go('settings')} aria-label="Settings"><Menu size={16} /></button>
          </div>
          <div className="pf-avatar">
            <span className="d-me-avwrap">
              <span className="d-me-ring"><Avatar url={profile?.avatar_url} name={name} big /></span>
              <button className="pf-cam" onClick={() => setEditing(true)} aria-label="Change photo"><Camera size={14} /></button>
              <button className="pf-story" onClick={() => setStorying(true)} aria-label="Add story"><Plus size={13} /></button>
            </span>
          </div>

          <div className="pf-stats">
            <div><b>{posts ? posts.length : '–'}</b><span>Posts</span></div>
            <div><b>{conns === null ? '–' : conns}</b><span>Connections</span></div>
            <div><b>{posts ? likes : '–'}</b><span>Likes</span></div>
          </div>

          <h2 className="pf-name">{name}{verified && <BadgeCheck size={18} className="pf-ver" aria-label="Verified" />}</h2>
          <p className="pf-user">{handle}</p>
          {profile?.headline && <p className="pf-headline">{profile.headline}</p>}
          {profile?.location && <p className="pf-loc"><MapPin size={13} /> {profile.location}</p>}
          <i className="pf-rule" aria-hidden="true" />
          {profile?.bio && <p className="pf-bio"><Briefcase size={14} /><span>{profile.bio}</span></p>}
          {site && <a className="d-me-site" href={site} target="_blank" rel="noopener noreferrer"><Link2 size={14} /> {prettySite(site)}</a>}
          {socials.length > 0 && (
            <div className="pf-socials">
              {socials.map(({ k, label, icon: Icon, url }) => (
                <a key={k} href={url} target="_blank" rel="noopener noreferrer"><Icon size={13} /> {label}</a>
              ))}
            </div>
          )}

          {completion < 100 && (
            <div className="d-me-complete">
              <div className="d-progress dark"><span style={{ width: `${completion}%` }} /></div>
              <small>Profile {completion}% complete. Add a headline, location, bio and photo.</small>
            </div>
          )}

          <div className="pf-actions">
            <button className="pf-edit" onClick={() => setEditing(true)}><Pencil size={14} /> Edit profile</button>
            <button className="pf-share" onClick={share}><Share2 size={14} /> Share profile</button>
          </div>
        </section>
      )}

      {!editing && (
        <>
          <div className="pf-tabs" role="tablist">
            {[['posts', 'Posts', LayoutGrid], ['reels', 'Reels', Video], ['tagged', 'Tagged', Repeat2]].map(([id, label, Icon]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
          {err && <p className="msg error">{err}</p>}
          <Grid posts={shown} onOpen={(p) => setView({ p, list: shown })} empty={emptyMsg} />
        </>
      )}

      {menu && (
        <div className="d-overlay center" onClick={() => setMenu(false)}>
          <div className="d-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="d-sheet-head"><h3>Create</h3>
              <button className="d-icon" onClick={() => setMenu(false)} aria-label="Close"><X size={20} /></button></div>
            <div className="d-sheet-grid">
              <button onClick={() => { setMenu(false); setCreating(true); }}><span><Film size={22} /></span>Post</button>
              <button onClick={() => { setMenu(false); setStorying(true); }}><span><CircleDot size={22} /></span>Story</button>
            </div>
          </div>
        </div>
      )}
      {creating && <CreatePost user={user} onClose={() => setCreating(false)} onDone={loadPosts} onToast={onToast} />}
      {storying && <AddStory me={user.id} onClose={() => setStorying(false)} onAdded={() => onToast('Story added. Find it on the Feed page.')} />}
      {view && <PostsScroller posts={view.list} startId={view.p.id} me={user.id} profile={profile} name={name} onClose={() => setView(null)} onDelete={removePost} />}
    </div>
  );
}
