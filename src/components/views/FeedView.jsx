import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Trash2, Flag, ImagePlus, X, Send, Newspaper } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadImage, uploadVideo, isVideoFile } from '../../lib/upload';
import StoriesBar from '../Stories.jsx';
import { useConnections } from '../People.jsx';
import Avatar from '../Avatar.jsx';

const PAGE = 15;

function feedError(e) {
  const m = (e && e.message) || '';
  if (/does not exist|schema cache|relation/i.test(m))
    return 'The feed is not set up yet. Run supabase/phase5_feed.sql in the Supabase SQL Editor.';
  return m || 'Something went wrong.';
}

function ago(iso) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/* ---------- One post ---------- */
function PostCard({ p, me, people, liked, onLike, onDelete, onReport, onComments, ensurePeople }) {
  const author = people[p.author_id];
  const mine = p.author_id === me;
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const loadComments = async () => {
    const { data, error } = await supabase
      .from('post_comments')
      .select('*')
      .eq('post_id', p.id)
      .order('created_at', { ascending: true })
      .limit(50);
    if (error) return setErr(feedError(error));
    setComments(data || []);
    setLoaded(true);
    ensurePeople((data || []).map((c) => c.author_id));
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !loaded) loadComments();
  };

  const addComment = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setErr('');
    const { data, error } = await supabase.from('post_comments').insert({ post_id: p.id, author_id: me, body }).select().single();
    setBusy(false);
    if (error) return setErr(feedError(error));
    setText('');
    setComments((c) => [...c, data]);
    onComments(p.id, 1);
  };

  const removeComment = async (c) => {
    const { error } = await supabase.from('post_comments').delete().eq('id', c.id);
    if (error) return setErr(feedError(error));
    setComments((arr) => arr.filter((x) => x.id !== c.id));
    onComments(p.id, -1);
  };

  return (
    <article className="d-post">
      <header className="d-post-head">
        <Avatar url={author?.avatar_url} name={author?.full_name || 'Member'} />
        <div className="d-post-who">
          <b>{author?.full_name || 'Member'}</b>
          <small>{ago(p.created_at)}</small>
        </div>
        {mine ? (
          <button className="d-icon" onClick={() => window.confirm('Delete this post?') && onDelete(p)} aria-label="Delete post"><Trash2 size={16} /></button>
        ) : (
          <button className="d-icon" onClick={() => window.confirm('Report this post as inappropriate?') && onReport(p)} aria-label="Report post"><Flag size={16} /></button>
        )}
      </header>

      {p.body && <p className="d-post-body">{p.body}</p>}
      {p.image_url && <img className="d-post-img" src={p.image_url} alt="" loading="lazy" />}
      {p.video_url && <video className="d-post-img d-post-video" src={p.video_url} controls playsInline preload="metadata" />}

      <footer className="d-post-actions">
        <button className={`d-act ${liked ? 'on' : ''}`} onClick={() => onLike(p)} aria-pressed={liked}>
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} /> {p.like_count > 0 ? p.like_count : 'Like'}
        </button>
        <button className={`d-act ${open ? 'on' : ''}`} onClick={toggle}>
          <MessageCircle size={18} /> {p.comment_count > 0 ? p.comment_count : 'Comment'}
        </button>
      </footer>

      {open && (
        <div className="d-comments">
          {!loaded && !err && <p className="d-sub">Loading…</p>}
          {comments.map((c) => {
            const a = people[c.author_id];
            return (
              <div className="d-comment" key={c.id}>
                <Avatar url={a?.avatar_url} name={a?.full_name || 'Member'} />
                <div className="d-comment-bubble">
                  <b>{a?.full_name || 'Member'} <small>{ago(c.created_at)}</small></b>
                  <p>{c.body}</p>
                </div>
                {(c.author_id === me || mine) && (
                  <button className="d-comment-x" onClick={() => removeComment(c)} aria-label="Delete comment"><X size={14} /></button>
                )}
              </div>
            );
          })}
          {err && <p className="msg error">{err}</p>}
          <form className="d-composer inline" onSubmit={addComment}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" maxLength={500} autoComplete="off" />
            <button className="d-send" disabled={!text.trim() || busy} aria-label="Send comment"><Send size={18} /></button>
          </form>
        </div>
      )}
    </article>
  );
}

/* ---------- Feed ---------- */
export default function FeedView({ user, name, avatarUrl, intent }) {
  const conn = useConnections(user.id);
  const connIds = conn.rows.filter((r) => r.status === 'accepted').map((r) => (r.requester_id === user.id ? r.addressee_id : r.requester_id));
  const connKey = connIds.slice().sort().join(',');

  const [tab, setTab] = useState('everyone');
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState({});
  const [liked, setLiked] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [posting, setPosting] = useState(false);
  const boxRef = useRef(null);
  const peopleRef = useRef({});

  useEffect(() => { if (intent && intent.compose && boxRef.current) boxRef.current.focus(); }, [intent]);

  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const ensurePeople = useCallback(async (ids) => {
    const need = [...new Set(ids)].filter((id) => id && !peopleRef.current[id]);
    if (!need.length) return;
    const { data } = await supabase.from('profiles').select('id,full_name,avatar_url').in('id', need);
    (data || []).forEach((x) => { peopleRef.current[x.id] = x; });
    setPeople({ ...peopleRef.current });
  }, []);

  const fetchPage = useCallback(async (cursor) => {
    setLoading(true);
    let q = supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(PAGE);
    if (tab === 'connections') q = q.in('author_id', [user.id, ...(connKey ? connKey.split(',') : [])]);
    if (cursor) q = q.lt('created_at', cursor);
    const { data, error } = await q;
    if (error) { setErr(feedError(error)); setLoading(false); return; }
    setErr('');
    const rows = data || [];
    setMore(rows.length === PAGE);
    setPosts((prev) => (cursor ? [...prev, ...rows] : rows));
    await ensurePeople(rows.map((r) => r.author_id));
    if (rows.length) {
      const l = await supabase.from('post_likes').select('post_id').eq('user_id', user.id).in('post_id', rows.map((r) => r.id));
      setLiked((prev) => new Set([...(cursor ? prev : []), ...(l.data || []).map((x) => x.post_id)]));
    }
    setLoading(false);
  }, [tab, connKey, user.id, ensurePeople]);

  useEffect(() => { fetchPage(null); }, [fetchPage]);

  const publish = async () => {
    const body = text.trim();
    if (!body && !file) return;
    setPosting(true);
    setErr('');
    try {
      const isVid = isVideoFile(file);
      const image_url = file && !isVid ? await uploadImage(user.id, 'post', file, 1280) : null;
      const video_url = file && isVid ? await uploadVideo(user.id, 'post', file) : null;
      const { data, error } = await supabase.from('posts').insert({ author_id: user.id, body: body || null, image_url, video_url }).select().single();
      if (error) throw error;
      await ensurePeople([user.id]);
      setPosts((p) => [data, ...p]);
      setText('');
      setFile(null);
    } catch (e) {
      setErr(feedError(e));
    }
    setPosting(false);
  };

  const applyLike = (p, add) => {
    setLiked((s) => { const n = new Set(s); if (add) n.add(p.id); else n.delete(p.id); return n; });
    setPosts((arr) => arr.map((x) => (x.id === p.id ? { ...x, like_count: Math.max(0, x.like_count + (add ? 1 : -1)) } : x)));
  };

  const onLike = async (p) => {
    const add = !liked.has(p.id);
    applyLike(p, add);
    const { error } = add
      ? await supabase.from('post_likes').insert({ post_id: p.id, user_id: user.id })
      : await supabase.from('post_likes').delete().eq('post_id', p.id).eq('user_id', user.id);
    if (error) { applyLike(p, !add); setNotice(feedError(error)); }
  };

  const onDelete = async (p) => {
    const { error } = await supabase.from('posts').delete().eq('id', p.id);
    if (error) return setNotice(feedError(error));
    setPosts((arr) => arr.filter((x) => x.id !== p.id));
  };

  const onReport = async (p) => {
    const { error } = await supabase.from('post_reports').insert({ reporter_id: user.id, post_id: p.id });
    setNotice(error && !/duplicate/i.test(error.message) ? feedError(error) : 'Thanks, we will review this post.');
  };

  const onComments = (id, delta) =>
    setPosts((arr) => arr.map((x) => (x.id === id ? { ...x, comment_count: Math.max(0, x.comment_count + delta) } : x)));

  return (
    <div className="d-feed">
      <h2 className="d-title">Feed</h2>
      <p className="d-sub">Share updates and see what your network is up to.</p>

      <StoriesBar user={user} name={name} avatarUrl={avatarUrl} />

      <section className="d-compose">
        <div className="d-compose-top">
          <Avatar url={avatarUrl} name={name} />
          <textarea
            ref={boxRef}
            rows={2}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's on your mind?"
          />
        </div>
        {preview && (
          <div className="d-compose-prev">
            {isVideoFile(file) ? <video src={preview} controls playsInline muted /> : <img src={preview} alt="" />}
            <button className="d-icon" onClick={() => setFile(null)} aria-label="Remove attachment"><X size={16} /></button>
          </div>
        )}
        <div className="d-compose-bar">
          <label className="d-chip">
            <ImagePlus size={16} /> Photo / Video
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
              hidden
              onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) setFile(f); e.target.value = ''; }}
            />
          </label>
          <button className="btn btn-primary d-small solid" onClick={publish} disabled={posting || (!text.trim() && !file)}>
            {posting ? 'Posting…' : 'Post'}
          </button>
        </div>
      </section>

      <div className="d-tabsbar" role="tablist">
        {[['everyone', 'Everyone'], ['connections', 'Connections']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {err && <p className="msg error d-gap">{err}</p>}
      {notice && <p className="msg info d-gap">{notice}</p>}

      <div className="d-list tight d-gap">
        {loading && posts.length === 0 && <p className="d-sub">Loading…</p>}
        {!loading && !err && posts.length === 0 && (
          <div className="d-empty">
            <Newspaper size={22} />
            <p>{tab === 'connections' ? 'No posts from your connections yet.' : 'No posts yet. Be the first to share something.'}</p>
          </div>
        )}
        {posts.map((p) => (
          <PostCard
            key={p.id}
            p={p}
            me={user.id}
            people={people}
            liked={liked.has(p.id)}
            onLike={onLike}
            onDelete={onDelete}
            onReport={onReport}
            onComments={onComments}
            ensurePeople={ensurePeople}
          />
        ))}
      </div>

      {more && (
        <button className="btn btn-outline d-small d-more" disabled={loading} onClick={() => fetchPage(posts[posts.length - 1].created_at)}>
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}
