import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Repeat2, Share2, X, Volume2, VolumeX, UserPlus, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConnections } from '../People.jsx';
import Avatar from '../Avatar.jsx';

const PAGE = 12;

async function loadPeople(ids) {
  let r = await supabase.from('profiles').select('id,full_name,avatar_url,username').in('id', ids);
  if (r.error) r = await supabase.from('profiles').select('id,full_name,avatar_url').in('id', ids);
  return r.data || [];
}

function Reel({ p, author, me, liked, reposted, rel, muted, setMuted, onLike, onRepost, onShare, onConnect, onAccept, active, setActive }) {
  const ref = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setActive(p.id); }, { threshold: 0.7 });
    io.observe(el);
    return () => io.disconnect();
  }, [p.id, setActive]);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (active) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
  }, [active]);

  const mine = p.author_id === me;
  const handle = author?.username ? `@${author.username}` : author?.full_name || 'Member';

  return (
    <section className="d-reel" ref={box}>
      <video
        ref={ref}
        src={p.video_url}
        loop
        playsInline
        muted={muted}
        preload={active ? 'auto' : 'metadata'}
        onClick={() => setMuted(!muted)}
      />
      <button className="d-reel-mute" onClick={() => setMuted(!muted)} aria-label={muted ? 'Unmute' : 'Mute'}>
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      <div className="d-reel-side">
        <button className={liked ? 'on' : ''} onClick={() => onLike(p)} aria-label="Like"><Heart size={26} fill={liked ? 'currentColor' : 'none'} /><span>{p.like_count || 0}</span></button>
        <button className={reposted ? 'on' : ''} onClick={() => onRepost(p)} aria-label="Repost"><Repeat2 size={27} /><span>{p.repost_count || 0}</span></button>
        <button onClick={() => onShare(p, author)} aria-label="Share"><Share2 size={25} /><span>Share</span></button>
      </div>
      <div className="d-reel-info">
        <div className="d-reel-who">
          <Avatar url={author?.avatar_url} name={author?.full_name || 'Member'} />
          <b>{handle}</b>
          {!mine && rel.state === 'none' && <button className="d-reel-connect" onClick={() => onConnect(p.author_id)}><UserPlus size={14} /> Follow</button>}
          {!mine && rel.state === 'received' && <button className="d-reel-connect" onClick={() => onAccept(rel.id)}><UserPlus size={14} /> Follow back</button>}
          {!mine && rel.state === 'sent' && <span className="d-reel-connect done">Requested</span>}
          {!mine && rel.state === 'connected' && <span className="d-reel-connect done"><Check size={14} /> Following</span>}
        </div>
        {p.body && <p>{p.body}</p>}
      </div>
    </section>
  );
}

export default function ReelsView({ user, onClose, onToast, startId }) {
  const conn = useConnections(user.id);
  const [reels, setReels] = useState([]);
  const [people, setPeople] = useState({});
  const [liked, setLiked] = useState(new Set());
  const [reposted, setReposted] = useState(new Set());
  const [active, setActive] = useState(null);
  const [muted, setMuted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(true);
  const [err, setErr] = useState('');
  const cursor = useRef(null);
  const busy = useRef(false);

  const fetchMore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    let q = supabase.from('posts').select('*').not('video_url', 'is', null).order('created_at', { ascending: false }).limit(PAGE);
    if (cursor.current) q = q.lt('created_at', cursor.current);
    let { data, error } = await q;
    if (!error && startId && !cursor.current) {
      // the video you tapped plays first, then the rest back to back
      const first = await supabase.from('posts').select('*').eq('id', startId).not('video_url', 'is', null).maybeSingle();
      if (first.data) data = [first.data, ...(data || []).filter((x) => x.id !== startId)];
    }
    if (error) {
      setErr(/video_url|does not exist|schema cache/i.test(error.message)
        ? 'Reels are not set up yet. Run supabase/phase18_stories_video.sql in the Supabase SQL Editor.' : error.message);
      setLoading(false); busy.current = false; return;
    }
    const rows = data || [];
    setMore(rows.length === PAGE);
    if (rows.length) {
      cursor.current = [...rows].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).pop().created_at;
      const ps = await loadPeople([...new Set(rows.map((r) => r.author_id))]);
      setPeople((m) => { const n = { ...m }; ps.forEach((x) => { n[x.id] = x; }); return n; });
      const ids = rows.map((r) => r.id);
      const [l, rp] = await Promise.all([
        supabase.from('post_likes').select('post_id').eq('user_id', user.id).in('post_id', ids),
        supabase.from('post_reposts').select('post_id').eq('user_id', user.id).in('post_id', ids),
      ]);
      setLiked((s) => new Set([...s, ...(l.data || []).map((x) => x.post_id)]));
      setReposted((s) => new Set([...s, ...(rp.data || []).map((x) => x.post_id)]));
    }
    setReels((a) => [...a, ...rows.filter((r) => !a.some((x) => x.id === r.id))]);
    setLoading(false);
    busy.current = false;
  }, [user.id, startId]);

  useEffect(() => { fetchMore(); }, [fetchMore]);

  // keep the next reels coming
  useEffect(() => {
    const i = reels.findIndex((r) => r.id === active);
    if (more && i >= 0 && i >= reels.length - 3) fetchMore();
  }, [active, reels, more, fetchMore]);

  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const patch = (id, f) => setReels((a) => a.map((x) => (x.id === id ? f(x) : x)));

  const toggle = async (p, set, setSet, field, table) => {
    const add = !set.has(p.id);
    const flip = (on) => {
      setSet((s) => { const n = new Set(s); if (on) n.add(p.id); else n.delete(p.id); return n; });
      patch(p.id, (x) => ({ ...x, [field]: Math.max(0, (x[field] || 0) + (on ? 1 : -1)) }));
    };
    flip(add);
    const col = table === 'post_likes' ? 'user_id' : 'user_id';
    const { error } = add
      ? await supabase.from(table).insert({ post_id: p.id, [col]: user.id })
      : await supabase.from(table).delete().eq('post_id', p.id).eq(col, user.id);
    if (error) { flip(!add); onToast(error.message); }
  };

  const onShare = async (p, author) => {
    const link = window.location.origin;
    const text = `${author?.full_name || 'A member'} on Connections: ${(p.body || 'Watch this reel').slice(0, 120)}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Connections', text, url: link });
      else { await navigator.clipboard.writeText(`${text} ${link}`); onToast('Link copied'); }
    } catch (e) { if (e && e.name !== 'AbortError') onToast(link); }
  };

  return (
    <div className="d-reels" role="dialog" aria-label="Reels">
      <button className="d-reels-x" onClick={onClose} aria-label="Close reels"><X size={24} /></button>
      <h2 className="d-reels-title">Reels</h2>
      {err && <p className="d-reels-msg">{err}</p>}
      {!err && !loading && reels.length === 0 && (
        <div className="d-reels-msg"><span style={{ fontSize: 34 }}>🎬</span><p>No reels yet. Post a video from your profile and it shows up here for everyone.</p></div>
      )}
      <div className="d-reels-scroll">
        {reels.map((p) => (
          <Reel
            key={p.id}
            p={p}
            me={user.id}
            author={people[p.author_id]}
            liked={liked.has(p.id)}
            reposted={reposted.has(p.id)}
            rel={conn.rel(p.author_id)}
            muted={muted}
            setMuted={setMuted}
            active={active === p.id || (active === null && reels[0] && reels[0].id === p.id)}
            setActive={setActive}
            onLike={(x) => toggle(x, liked, setLiked, 'like_count', 'post_likes')}
            onRepost={(x) => toggle(x, reposted, setReposted, 'repost_count', 'post_reposts')}
            onShare={onShare}
            onConnect={(id) => conn.connect(id)}
            onAccept={(id) => conn.accept(id)}
          />
        ))}
        {loading && reels.length > 0 && <div className="d-reel loading">Loading…</div>}
      </div>
    </div>
  );
}
