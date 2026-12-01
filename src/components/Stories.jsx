import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, X, Trash2, Eye } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadImage, uploadVideo, isVideoFile } from '../lib/upload';
import Avatar from './Avatar.jsx';

const IMG_MS = 5000;

function storyError(e) {
  const m = (e && e.message) || '';
  if (/does not exist|schema cache|relation/i.test(m))
    return 'Stories are not set up yet. Run supabase/phase18_stories_video.sql in the Supabase SQL Editor.';
  return m || 'Something went wrong.';
}

/* ---------- Fullscreen viewer ---------- */
function StoryViewer({ groups, startGroup, me, people, onClose, onChanged, onSeen }) {
  const [g, setG] = useState(startGroup);
  const [i, setI] = useState(0);
  const [pct, setPct] = useState(0);
  const [views, setViews] = useState(null);
  const group = groups[g];
  const story = group && group.items[i];
  const videoRef = useRef(null);
  const mine = group && group.author === me;

  const next = useCallback(() => {
    if (!group) return;
    if (i < group.items.length - 1) setI(i + 1);
    else if (g < groups.length - 1) { setG(g + 1); setI(0); }
    else onClose();
  }, [g, i, group, groups.length, onClose]);

  const prev = () => {
    if (i > 0) setI(i - 1);
    else if (g > 0) { setG(g - 1); setI(0); }
  };

  // mark seen + progress for photos
  useEffect(() => {
    if (!story) return undefined;
    setPct(0);
    setViews(null);
    if (!mine) {
      supabase.from('story_views').upsert({ story_id: story.id, viewer_id: me }, { onConflict: 'story_id,viewer_id', ignoreDuplicates: true }).then(() => {}, () => {});
      onSeen(story.id);
    } else {
      supabase.from('story_views').select('viewer_id', { count: 'exact', head: true }).eq('story_id', story.id).then((r) => setViews(r.count || 0), () => {});
    }
    if (story.media_type === 'video') return undefined;
    const start = Date.now();
    const t = setInterval(() => {
      const p = (Date.now() - start) / IMG_MS;
      if (p >= 1) { clearInterval(t); next(); } else setPct(p * 100);
    }, 60);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story && story.id]);

  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const remove = async () => {
    if (!window.confirm('Delete this story?')) return;
    const { error } = await supabase.from('stories').delete().eq('id', story.id);
    if (error) return;
    onChanged();
    onClose();
  };

  if (!story) return null;
  const who = people[group.author];

  return (
    <div className="d-story" role="dialog" aria-label="Story">
      <div className="d-story-bars">
        {group.items.map((s, idx) => (
          <span key={s.id}><i style={{ width: idx < i ? '100%' : idx === i ? `${pct}%` : '0%' }} /></span>
        ))}
      </div>
      <div className="d-story-head">
        <Avatar url={who?.avatar_url} name={who?.full_name || 'Member'} />
        <b>{mine ? 'Your story' : who?.full_name || 'Member'}</b>
        <button className="d-story-x" onClick={onClose} aria-label="Close"><X size={22} /></button>
      </div>
      <div className="d-story-stage">
        {story.media_type === 'video' ? (
          <video
            key={story.id}
            ref={videoRef}
            src={story.media_url}
            autoPlay
            playsInline
            onTimeUpdate={(e) => e.target.duration && setPct((e.target.currentTime / e.target.duration) * 100)}
            onEnded={next}
          />
        ) : (
          <img src={story.media_url} alt="" />
        )}
        <button className="d-story-tap l" onClick={prev} aria-label="Previous" />
        <button className="d-story-tap r" onClick={next} aria-label="Next" />
      </div>
      {story.caption && <p className="d-story-cap">{story.caption}</p>}
      {mine && (
        <div className="d-story-foot">
          <span><Eye size={16} /> {views === null ? '…' : views} {views === 1 ? 'view' : 'views'}</span>
          <button onClick={remove}><Trash2 size={16} /> Delete</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Add story ---------- */
export function AddStory({ me, onClose, onAdded }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [caption, setCaption] = useState('');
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
      const video = isVideoFile(file);
      const url = video ? await uploadVideo(me, 'story', file, 30) : await uploadImage(me, 'story', file, 1080);
      const { error } = await supabase.from('stories').insert({
        author_id: me, media_url: url, media_type: video ? 'video' : 'image', caption: caption.trim() || null,
      });
      if (error) throw error;
      onAdded();
      onClose();
    } catch (e) {
      setErr(storyError(e));
    }
    setBusy(false);
  };

  return (
    <div className="d-overlay center" onClick={onClose}>
      <div className="d-sheet form" onClick={(e) => e.stopPropagation()}>
        <div className="d-sheet-head">
          <h3>Add to your story</h3>
          <button className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <label className="d-story-pick">
          {preview ? (
            isVideoFile(file) ? <video src={preview} muted playsInline /> : <img src={preview} alt="" />
          ) : (
            <span><Plus size={22} /> Choose a photo or video (up to 30 s)</span>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
            hidden
            onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) setFile(f); e.target.value = ''; }}
          />
        </label>
        <label className="d-field"><span>Caption (optional)</span>
          <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} placeholder="Say something…" /></label>
        <p className="d-sub">Stories disappear after 24 hours and are visible to your connections.</p>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={!file || busy} onClick={post}>{busy ? 'Sharing…' : 'Share story'}</button>
      </div>
    </div>
  );
}

/* ---------- Bar ---------- */
export default function StoriesBar({ user, name, avatarUrl }) {
  const [groups, setGroups] = useState([]);
  const [people, setPeople] = useState({});
  const [seen, setSeen] = useState(new Set());
  const [open, setOpen] = useState(null); // group index
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('stories').select('*').gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: true }).limit(300);
    if (error) { setErr(storyError(error)); return; }
    setErr('');
    const by = new Map();
    (data || []).forEach((s) => { if (!by.has(s.author_id)) by.set(s.author_id, []); by.get(s.author_id).push(s); });
    const ids = [...by.keys()];
    let pmap = {};
    if (ids.length) {
      let p = await supabase.from('profiles').select('id,full_name,avatar_url,username').in('id', ids);
      if (p.error) p = await supabase.from('profiles').select('id,full_name,avatar_url').in('id', ids);
      (p.data || []).forEach((x) => { pmap[x.id] = x; });
      const v = await supabase.from('story_views').select('story_id').eq('viewer_id', user.id).in('story_id', (data || []).map((s) => s.id));
      setSeen(new Set((v.data || []).map((x) => x.story_id)));
    }
    pmap[user.id] = { id: user.id, full_name: name, avatar_url: avatarUrl };
    setPeople(pmap);
    const list = ids.map((a) => ({ author: a, items: by.get(a) }));
    // own first, then people with unseen stories
    setGroups(list);
  }, [user.id, name, avatarUrl]);

  useEffect(() => { load(); }, [load]);

  const allSeen = (g) => g.items.every((s) => seen.has(s.id) || g.author === user.id);
  const mineIdx = groups.findIndex((g) => g.author === user.id);
  const others = groups.map((g, idx) => ({ g, idx })).filter((x) => x.g.author !== user.id)
    .sort((a, b) => Number(allSeen(a.g)) - Number(allSeen(b.g)));

  // viewer walks groups in displayed order
  const ordered = [...(mineIdx >= 0 ? [groups[mineIdx]] : []), ...others.map((x) => x.g)];
  const openAuthor = (author) => setOpen(ordered.findIndex((g) => g.author === author));

  if (err && /not set up/i.test(err)) return <p className="msg info d-gap">{err}</p>;

  return (
    <>
      <div className="d-stories" aria-label="Stories">
        <div className="d-story-item">
          <button className={`d-story-ring ${mineIdx >= 0 ? 'has seen' : 'none'}`} onClick={() => (mineIdx >= 0 ? openAuthor(user.id) : setAdding(true))} aria-label="Your story">
            <Avatar url={avatarUrl} name={name} big />
          </button>
          <button className="d-story-add" onClick={() => setAdding(true)} aria-label="Add story"><Plus size={14} /></button>
          <span>Your story</span>
        </div>
        {others.map(({ g }) => {
          const p = people[g.author];
          return (
            <div className="d-story-item" key={g.author}>
              <button className={`d-story-ring has ${allSeen(g) ? 'seen' : ''}`} onClick={() => openAuthor(g.author)}>
                <Avatar url={p?.avatar_url} name={p?.full_name || 'Member'} big />
              </button>
              <span className="d-story-name">{p?.username || p?.full_name || 'Member'}</span>
            </div>
          );
        })}
      </div>

      {open !== null && open >= 0 && (
        <StoryViewer
          groups={ordered}
          startGroup={open}
          me={user.id}
          people={people}
          onClose={() => setOpen(null)}
          onChanged={load}
          onSeen={(id) => setSeen((s) => new Set(s).add(id))}
        />
      )}
      {adding && <AddStory me={user.id} onClose={() => setAdding(false)} onAdded={load} />}
    </>
  );
}
