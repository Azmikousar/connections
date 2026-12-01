import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Trash2, Flag, X, Send, Newspaper, Repeat2, Share2, Film, UserPlus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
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
function PostCard({ p, me, people, conn, liked, reposted, onRepost, onShare, onLike, onDelete, onReport, onComments, ensurePeople }) {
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
          <small>{author?.username ? `@${author.username} · ` : ''}{ago(p.created_at)}</small>
        </div>
        {!mine && conn.rel(p.author_id).state === 'none' && (
          <button className="d-post-connect" onClick={() => conn.connect(p.author_id)}><UserPlus size={14} /> Connect</button>
        )}
        {!mine && conn.rel(p.author_id).state === 'sent' && <span className="d-post-connect done">Requested</span>}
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
        <button className={`d-act ${reposted ? 'on' : ''}`} onClick={() => onRepost(p)} aria-pressed={reposted}>
          <Repeat2 size={19} /> {p.repost_count > 0 ? p.repost_count : 'Repost'}
        </button>
        <button className="d-act" onClick={() => onShare(p, author)}>
          <Share2 size={17} /> Share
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
export default function FeedView({ user, name, avatarUrl, go }) {
  const conn = useConnections(user.id);
  const connIds = conn.rows.filter((r) => r.status === 'accepted').map((r) => (r.requester_id === user.id ? r.addressee_id : r.requester_id));
  const connKey = connIds.slice().sort().join(',');

  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState({});
  const [liked, setLiked] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const [reposted, setReposted] = useState(new Set());
  const peopleRef = useRef({});

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const ensurePeople = useCallback(async (ids) => {
    const need = [...new Set(ids)].filter((id) => id && !peopleRef.current[id]);
    if (!need.length) return;
    let r = await supabase.from('profiles').select('id,full_name,avatar_url,username').in('id', need);
    if (r.error) r = await supabase.from('profiles').select('id,full_name,avatar_url').in('id', need);
    (r.data || []).forEach((x) => { peopleRef.current[x.id] = x; });
    setPeople({ ...peopleRef.current });
  }, []);

  const fetchPage = useCallback(async (cursor) => {
    setLoading(true);
    let q = supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(PAGE);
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
      const rp = await supabase.from('post_reposts').select('post_id').eq('user_id', user.id).in('post_id', rows.map((r) => r.id));
      setReposted((prev) => new Set([...(cursor ? prev : []), ...(rp.data || []).map((x) => x.post_id)]));
    }
    setLoading(false);
  }, [user.id, ensurePeople]);

  useEffect(() => { fetchPage(null); }, [fetchPage]);

  const onRepost = async (p) => {
    const add = !reposted.has(p.id);
    const flip = (on) => {
      setReposted((st) => { const n = new Set(st); if (on) n.add(p.id); else n.delete(p.id); return n; });
      setPosts((arr) => arr.map((x) => (x.id === p.id ? { ...x, repost_count: Math.max(0, (x.repost_count || 0) + (on ? 1 : -1)) } : x)));
    };
    flip(add);
    const { error } = add
      ? await supabase.from('post_reposts').insert({ post_id: p.id, user_id: user.id })
      : await supabase.from('post_reposts').delete().eq('post_id', p.id).eq('user_id', user.id);
    if (error) {
      flip(!add);
      setNotice(/does not exist|schema cache|relation/i.test(error.message) ? 'Reposts are not set up yet. Run supabase/phase19_username_reposts.sql in the Supabase SQL Editor.' : feedError(error));
    } else if (add) setNotice('Reposted to your profile');
  };

  const onShare = async (p, author) => {
    const link = window.location.origin;
    const text = `${author?.full_name || 'A member'} on Connections: ${(p.body || 'Check out this post').slice(0, 120)}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Connections', text, url: link });
      else { await navigator.clipboard.writeText(`${text} ${link}`); setNotice('Link copied'); }
    } catch (e) {
      if (e && e.name !== 'AbortError') setNotice(link);
    }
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
      <div className="d-feed-top">
        <h2 className="d-title">Feed</h2>
        <button className="d-feed-reels" onClick={() => go('reels')}><Film size={16} /> Reels</button>
      </div>

      <StoriesBar user={user} name={name} avatarUrl={avatarUrl} />

      {err && <p className="msg error d-gap">{err}</p>}
      {notice && <p className="msg info d-gap">{notice}</p>}

      <div className="d-list tight d-gap">
        {loading && posts.length === 0 && <p className="d-sub">Loading…</p>}
        {!loading && !err && posts.length === 0 && (
          <div className="d-empty">
            <Newspaper size={22} />
            <p>No posts yet. Add yours from your profile.</p>
          </div>
        )}
        {posts.map((p) => (
          <PostCard
            key={p.id}
            p={p}
            me={user.id}
            people={people}
            conn={conn}
            liked={liked.has(p.id)}
            reposted={reposted.has(p.id)}
            onRepost={onRepost}
            onShare={onShare}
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
