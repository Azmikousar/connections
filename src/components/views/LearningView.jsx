import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, Search, ArrowLeft, ArrowRight, Plus, Lock, PlayCircle, CheckCircle2, Circle, Award, Printer, Compass, Users, SlidersHorizontal, Star, Tag, Layers, BadgeCheck, Play } from 'lucide-react';
import Avatar from '../Avatar.jsx';
import { supabase } from '../../lib/supabase';
import { safeUrl, money } from '../../lib/util';
import CourseEditor, { learnError } from './CourseEditor.jsx';

const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const lessonCount = (c) => (c.lessons && c.lessons[0] ? c.lessons[0].count : 0);
const priceLabel = (c) => (Number(c.price) > 0 ? money(c.price) : 'Free');

// YouTube links play inside the page; other links open in a new tab
function youTubeId(u) {
  try {
    const url = new URL(u);
    if (url.hostname === 'youtu.be') return url.pathname.slice(1);
    if (/(^|\.)youtube\.com$/.test(url.hostname)) return url.searchParams.get('v') || (url.pathname.match(/\/(embed|shorts)\/([\w-]{6,})/) || [])[2] || null;
  } catch { /* not a URL */ }
  return null;
}

// instructor names, photos and verified ticks for a list of courses
function useInstructors(rows) {
  const [map, setMap] = useState({});
  const key = (rows || []).map((c) => c.instructor_id).join(',');
  useEffect(() => {
    const ids = [...new Set((rows || []).map((c) => c.instructor_id).filter(Boolean))];
    if (!ids.length) return;
    (async () => {
      const [p, b] = await Promise.all([
        supabase.from('profiles').select('id,full_name,avatar_url').in('id', ids),
        supabase.from('businesses').select('owner_id').in('owner_id', ids).eq('verified', true),
      ]);
      const ver = new Set((b.data || []).map((x) => x.owner_id));
      setMap(Object.fromEntries((p.data || []).map((x) => [x.id, { ...x, verified: ver.has(x.id) }])));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}

function CourseCard({ c, onOpen, progress, who, cta }) {
  const n = lessonCount(c);
  return (
    <article className="lr-card">
      <div className="lr-card-top" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
        <span className="lr-cover">
          {c.cover_url ? <img src={c.cover_url} alt="" loading="lazy" /> : <GraduationCap size={34} />}
          <em className={c.level}><i /> {LEVELS[c.level]}</em>
          {c.enrolled_count >= 10 && <b className="pop">Popular</b>}
        </span>
        <div className="lr-main">
          <h3>{c.title} {!c.published && <span className="lr-draft">Draft</span>}</h3>
          {c.description && <p>{c.description}</p>}
          <div className="lr-meta">
            <span><PlayCircle size={14} /> {n} lesson{n === 1 ? '' : 's'}</span>
            <span><Users size={14} /> {c.enrolled_count} learner{c.enrolled_count === 1 ? '' : 's'}</span>
            <span className="price"><Tag size={14} /> {priceLabel(c)}</span>
          </div>
        </div>
      </div>
      {progress != null && <div className="d-progress dark lr-prog"><span style={{ width: `${progress}%` }} /></div>}
      <div className="lr-foot">
        <span className="lr-by">
          <Avatar url={who?.avatar_url || null} name={who?.full_name || 'Instructor'} />
          <span>By {who?.full_name || 'Instructor'}</span>
          {who?.verified && <BadgeCheck size={16} className="ver" />}
        </span>
        <button className="lr-start" onClick={onOpen}><Play size={14} fill="currentColor" /> {cta || (progress != null ? (progress > 0 ? 'Continue' : 'Start Learning') : 'Start Learning')}</button>
      </div>
    </article>
  );
}

/* ---------- Certificate ---------- */
function Certificate({ name, course, date, onClose }) {
  return (
    <div className="d-overlay center" onClick={onClose}>
      <div className="d-sheet d-cert" onClick={(e) => e.stopPropagation()}>
        <Award size={36} />
        <p>Certificate of completion</p>
        <h2>{name}</h2>
        <p>has completed</p>
        <h3>{course.title}</h3>
        <small>{new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} · Connections</small>
        <div className="d-cert-actions">
          <button className="btn btn-primary d-small" onClick={() => window.print()}><Printer size={16} /> Print</button>
          <button className="btn btn-outline d-small" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Lesson player ---------- */
function Player({ course, lessons, user, name, startAt, onBack }) {
  const [idx, setIdx] = useState(Math.max(0, startAt));
  const [content, setContent] = useState(null);
  const [done, setDone] = useState({});
  const [err, setErr] = useState('');
  const [cert, setCert] = useState(false);
  const lesson = lessons[idx];

  const loadDone = useCallback(async () => {
    const { data } = await supabase.from('lesson_progress').select('lesson_id,done_at').eq('course_id', course.id).eq('user_id', user.id);
    setDone(Object.fromEntries((data || []).map((r) => [r.lesson_id, r.done_at])));
  }, [course.id, user.id]);
  useEffect(() => { loadDone(); }, [loadDone]);

  useEffect(() => {
    if (!lesson) return;
    setContent(null);
    setErr('');
    supabase.from('lesson_content').select('*').eq('lesson_id', lesson.id).maybeSingle().then(({ data, error }) => {
      if (error) setErr(learnError(error));
      setContent(data || {});
    });
  }, [lesson]);

  const total = lessons.length;
  const count = lessons.filter((l) => done[l.id]).length;
  const pct = total ? Math.round((count / total) * 100) : 0;

  const toggle = async () => {
    if (done[lesson.id]) await supabase.from('lesson_progress').delete().eq('lesson_id', lesson.id).eq('user_id', user.id);
    else {
      const { error } = await supabase.from('lesson_progress').insert({ user_id: user.id, lesson_id: lesson.id, course_id: course.id });
      if (error) return setErr(learnError(error));
    }
    await loadDone();
  };

  const finishAndNext = async () => {
    if (!done[lesson.id]) await toggle();
    if (idx < total - 1) setIdx(idx + 1);
    else window.scrollTo({ top: 0 });
  };

  if (!lesson) return <div><button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Course</button><p className="d-sub">This course has no lessons yet.</p></div>;

  const vid = content?.video_url ? safeUrl(content.video_url) : null;
  const yt = vid ? youTubeId(vid) : null;
  const finished = total > 0 && count === total;
  const lastDone = Object.values(done).sort().pop();

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> {course.title}</button>
      <div className="d-progress dark"><span style={{ width: `${pct}%` }} /></div>
      <small className="d-line">{count} of {total} lessons complete · {pct}%</small>
      {finished && <button className="btn btn-primary" onClick={() => setCert(true)}><Award size={17} /> View certificate</button>}

      <h2 className="d-title">{idx + 1}. {lesson.title}</h2>
      {err && <p className="msg error">{err}</p>}
      {!content && !err && <p className="d-sub">Loading…</p>}
      {yt && (
        <div className="d-video"><iframe title={lesson.title} src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}`} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen /></div>
      )}
      {vid && !yt && <a className="btn btn-outline" href={vid} target="_blank" rel="noopener noreferrer"><PlayCircle size={17} /> Open video</a>}
      {content && content.body && <p className="d-prod-desc">{content.body}</p>}

      <div className="d-buy">
        <button className="btn btn-primary" onClick={finishAndNext}>{idx < total - 1 ? 'Complete & next' : 'Complete'}</button>
        <button className="btn btn-outline" onClick={toggle}>{done[lesson.id] ? 'Mark as not done' : 'Mark as done'}</button>
      </div>

      <h3 className="d-h">Lessons</h3>
      <div className="d-list tight">
        {lessons.map((l, i) => (
          <button key={l.id} className={`d-lesson ${i === idx ? 'on' : ''}`} onClick={() => setIdx(i)}>
            {done[l.id] ? <CheckCircle2 size={18} className="ok" /> : <Circle size={18} />}
            <span>{i + 1}. {l.title}</span>
          </button>
        ))}
      </div>
      {cert && <Certificate name={name} course={course} date={lastDone || new Date().toISOString()} onClose={() => setCert(false)} />}
    </div>
  );
}

/* ---------- Course page ---------- */
function CoursePage({ id, user, name, onBack, onToast }) {
  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [instructor, setInstructor] = useState(null);
  const [enr, setEnr] = useState(null);
  const [doneIds, setDoneIds] = useState([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('info'); // info | learn
  const [startAt, setStartAt] = useState(0);

  const load = useCallback(async () => {
    const c = await supabase.from('courses').select('*').eq('id', id).maybeSingle();
    if (c.error) return setErr(learnError(c.error));
    if (!c.data) return setErr('This course is not available.');
    setCourse(c.data);
    const [l, p, e, pr] = await Promise.all([
      supabase.from('lessons').select('*').eq('course_id', id).order('position').order('created_at'),
      supabase.from('lesson_progress').select('lesson_id').eq('course_id', id).eq('user_id', user.id),
      supabase.from('enrollments').select('*').eq('course_id', id).eq('user_id', user.id).maybeSingle(),
      supabase.from('profiles').select('full_name').eq('id', c.data.instructor_id).maybeSingle(),
    ]);
    setLessons(l.data || []);
    setDoneIds((p.data || []).map((x) => x.lesson_id));
    setEnr(e.data || null);
    setInstructor(pr.data);
  }, [id, user.id]);

  useEffect(() => { load(); }, [load]);

  if (err) return <div><button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Learning</button><p className="msg error">{err}</p></div>;
  if (!course) return <p className="d-sub">Loading…</p>;

  const mine = course.instructor_id === user.id;
  const active = mine || (enr && enr.status === 'active');

  if (mode === 'learn')
    return <Player course={course} lessons={lessons} user={user} name={name} startAt={startAt} onBack={() => { setMode('info'); load(); }} />;

  const enrol = async () => {
    setBusy(true);
    const { error } = await supabase.from('enrollments').insert({ course_id: id, user_id: user.id, user_name: name });
    setBusy(false);
    if (error) return onToast(learnError(error));
    onToast(Number(course.price) > 0 ? 'Request sent. The instructor will approve you.' : "You're enrolled");
    load();
  };
  const leave = async () => {
    if (!window.confirm('Leave this course? Your progress is kept if you rejoin.')) return;
    await supabase.from('enrollments').delete().eq('id', enr.id);
    load();
  };

  const firstTodo = Math.max(0, lessons.findIndex((l) => !doneIds.includes(l.id)));
  const pct = lessons.length ? Math.round((doneIds.length / lessons.length) * 100) : 0;

  const openLesson = (i) => {
    if (active || lessons[i].is_preview) { setStartAt(i); setMode('learn'); }
    else onToast('Enrol to open this lesson');
  };

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Learning</button>
      {course.cover_url && <img className="d-prod-main" src={course.cover_url} alt="" />}
      <h2 className="d-title">{course.title}</h2>
      <div className="d-tags">
        <span className="d-tag">{LEVELS[course.level]}</span>
        <span className="d-tag">{lessons.length} lessons</span>
        <span className="d-tag pay">{priceLabel(course)}</span>
        <span className="d-tag">{course.enrolled_count} learners</span>
      </div>
      {instructor && <p className="d-sub">Taught by <b>{instructor.full_name || 'a member'}</b></p>}
      {!course.published && <p className="msg info">Draft: only you can see this course.</p>}
      {course.description && <p className="d-prod-desc">{course.description}</p>}

      {mine ? (
        <p className="msg info">This is your course. Manage it from Learning → Teaching.</p>
      ) : active ? (
        <div className="d-buy">
          <div className="d-progress dark"><span style={{ width: `${pct}%` }} /></div>
          <button className="btn btn-primary" onClick={() => openLesson(firstTodo)}>{doneIds.length ? 'Continue learning' : 'Start learning'} · {pct}%</button>
          <button className="btn btn-outline" onClick={leave}>Leave course</button>
        </div>
      ) : enr && enr.status === 'pending' ? (
        <div className="d-buy">
          <p className="msg info">Request sent. Pay the instructor directly; you get access once they approve.</p>
          <button className="btn btn-outline" onClick={leave}>Cancel request</button>
        </div>
      ) : (
        <button className="btn btn-primary" disabled={busy || !course.published} onClick={enrol}>
          {Number(course.price) > 0 ? `Request to enrol · ${money(course.price)}` : 'Enrol for free'}
        </button>
      )}
      {!mine && Number(course.price) > 0 && !active && <p className="d-note">Paid courses: you pay the instructor directly and they approve your access. Online payment is coming soon.</p>}

      <h3 className="d-h">Lessons</h3>
      <div className="d-list tight">
        {lessons.length === 0 && <p className="d-sub">No lessons yet.</p>}
        {lessons.map((l, i) => (
          <button key={l.id} className="d-lesson" onClick={() => openLesson(i)}>
            {active ? (doneIds.includes(l.id) ? <CheckCircle2 size={18} className="ok" /> : <Circle size={18} />) : l.is_preview ? <PlayCircle size={18} /> : <Lock size={18} />}
            <span>{i + 1}. {l.title}</span>
            {l.is_preview && !active && <em className="d-tag">Free preview</em>}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Tabs ---------- */
function MyLearning({ user, onOpen }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const who = useInstructors(rows);
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('enrollments').select('status, course:courses(*, lessons(count))').eq('user_id', user.id).order('created_at', { ascending: false });
      if (error) return setErr(learnError(error));
      const list = (data || []).filter((r) => r.course);
      const prog = list.length ? await supabase.from('lesson_progress').select('course_id').in('course_id', list.map((r) => r.course.id)).eq('user_id', user.id) : { data: [] };
      const doneBy = {};
      (prog.data || []).forEach((p) => { doneBy[p.course_id] = (doneBy[p.course_id] || 0) + 1; });
      setRows(list.map((r) => ({ ...r.course, _status: r.status, _pct: lessonCount(r.course) ? Math.round(((doneBy[r.course.id] || 0) / lessonCount(r.course)) * 100) : 0 })));
    })();
  }, [user.id]);
  return (
    <div className="lr-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><GraduationCap size={22} /><p>You have not enrolled in any course yet.</p></div>}
      {(rows || []).map((c) => (
        <div key={c.id}>
          <CourseCard c={c} who={who[c.instructor_id]} progress={c._status === 'active' ? c._pct : null} cta={c._status === 'pending' ? 'View' : undefined} onOpen={() => onOpen(c.id)} />
          {c._status === 'pending' && <small className="lr-pend">Awaiting instructor approval</small>}
        </div>
      ))}
    </div>
  );
}

function Teaching({ user, onToast, startNew }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(startNew ? 'new' : null);
  const who = useInstructors(rows);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('courses').select('*, lessons(count)').eq('instructor_id', user.id).order('created_at', { ascending: false });
    if (error) setErr(learnError(error));
    else { setErr(''); setRows(data || []); }
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  if (editing) return <CourseEditor course={editing === 'new' ? null : editing} userId={user.id} onToast={onToast} onBack={() => { setEditing(null); load(); }} />;

  return (
    <div className="lr-list">
      {err && <p className="msg error">{err}</p>}
      <button className="lr-create-btn" onClick={() => setEditing('new')}><Plus size={18} /> Create course</button>
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><GraduationCap size={22} /><p>Share what you know. Create your first course.</p></div>}
      {(rows || []).map((c) => <CourseCard key={c.id} c={c} who={who[c.instructor_id]} cta="Edit course" onOpen={() => setEditing(c)} />)}
    </div>
  );
}

/* ---------- Main ---------- */
function HeroArt() {
  return (
    <svg viewBox="0 0 170 150" className="lr-art" aria-hidden="true">
      <circle cx="95" cy="72" r="62" fill="rgba(196,170,255,0.35)" />
      <path d="M20 110l70-14 66 12-70 18z" fill="#7c3aed" />
      <path d="M20 110v10l70 18v-10zM90 128v10l66-20v-10z" fill="#5b21b6" />
      <path d="M26 112l66 13 58-16" fill="none" stroke="#ede4ff" strokeWidth="3" />
      <ellipse cx="92" cy="70" rx="26" ry="14" fill="#4c1d95" />
      <path d="M66 70v16c0 10 52 10 52 0V70z" fill="#5b21b6" />
      <path d="M92 28l-56 22 56 22 56-22z" fill="#3b1480" />
      <path d="M92 28l56 22-56 22" fill="#4c1d95" />
      <path d="M134 54v26" stroke="#fbbf24" strokeWidth="3" /><circle cx="134" cy="84" r="4" fill="#fbbf24" />
      <circle cx="132" cy="108" r="17" fill="#fff" /><path d="M127 99l16 9-16 9z" fill="#6d28d9" />
      <path d="M32 24l4 8 8 4-8 4-4 8-4-8-8-4 8-4z" fill="#8b5cf6" />
      <path d="M150 38l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#a78bfa" />
    </svg>
  );
}

const CHIPS = [['', 'All', Star], ['free', 'Free', Tag], ['beginner', 'Beginner', Layers], ['intermediate', 'Intermediate', Layers], ['advanced', 'Advanced', Layers]];

export default function LearningView({ user, name, intent, onToast }) {
  const [tab, setTab] = useState(intent && intent.create ? 'teach' : 'browse');
  const [startNew, setStartNew] = useState(!!(intent && intent.create));
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [free, setFree] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const who = useInstructors(rows);

  useEffect(() => {
    if (tab !== 'browse' || openId) return undefined;
    setLoading(true);
    const t = setTimeout(async () => {
      let query = supabase.from('courses').select('*, lessons(count)').eq('published', true).order('created_at', { ascending: false }).limit(60);
      const term = q.trim().replace(/[%,()]/g, ' ');
      if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
      if (level) query = query.eq('level', level);
      if (free) query = query.eq('price', 0);
      const { data, error } = await query;
      setLoading(false);
      if (error) setErr(learnError(error));
      else { setErr(''); setRows(data || []); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, level, free, tab, openId]);

  if (openId) return <div className="lr-page"><CoursePage id={openId} user={user} name={name} onBack={() => setOpenId(null)} onToast={onToast} /></div>;

  const pick = (k) => {
    if (k === '') { setLevel(''); setFree(false); }
    else if (k === 'free') setFree(!free);
    else setLevel(level === k ? '' : k);
  };
  const on = (k) => (k === '' ? !level && !free : k === 'free' ? free : level === k);

  return (
    <div className="lr">
      <section className="lr-hero">
        <div>
          <h1>Learning</h1>
          <i aria-hidden="true" />
          <p>Learn new skills, or teach what you know. Grow together with Connections. 🚀</p>
        </div>
        <HeroArt />
      </section>

      <div className="lr-tabs" role="tablist">
        {[['browse', 'Browse', Compass], ['mine', 'My Learning', GraduationCap], ['teach', 'Teaching', Users]].map(([id, label, Ic]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); if (id !== 'teach') setStartNew(false); }}><Ic size={17} /> {label}</button>
        ))}
      </div>

      {tab === 'mine' && <MyLearning user={user} onOpen={setOpenId} />}
      {tab === 'teach' && <Teaching key={startNew ? 'n' : 't'} user={user} onToast={onToast} startNew={startNew} />}
      {tab === 'browse' && (
        <>
          <label className="lr-search">
            <Search size={19} />
            <input placeholder="Search courses…" value={q} onChange={(e) => setQ(e.target.value)} />
            <SlidersHorizontal size={19} />
          </label>

          <button className="lr-banner" onClick={() => { setStartNew(true); setTab('teach'); }}>
            <svg viewBox="0 0 120 90" aria-hidden="true">
              <rect x="22" y="14" width="76" height="50" rx="5" fill="#ede4ff" /><rect x="28" y="20" width="64" height="38" rx="3" fill="#4c1d95" />
              <path d="M54 30l18 10-18 10z" fill="#c4b5fd" /><path d="M8 68h104l-8 10H16z" fill="#d9c8fa" />
              <circle cx="96" cy="14" r="9" fill="#fbbf24" /><path d="M92 26h8" stroke="#fff" strokeWidth="3" />
            </svg>
            <div><b>Create Your Course</b><small>Share your knowledge with the community and inspire others.</small></div>
            <span><ArrowRight size={20} /></span>
          </button>

          <div className="lr-chips">
            {CHIPS.map(([k, label, Ic]) => <button key={k || 'all'} className={on(k) ? 'on' : ''} onClick={() => pick(k)}><Ic size={15} /> {label}</button>)}
          </div>

          {err && <p className="msg error d-gap">{err}</p>}
          {loading && <p className="d-sub d-gap">Loading…</p>}
          {!loading && !err && rows.length === 0 && <div className="d-empty"><GraduationCap size={22} /><p>No courses found. Create the first one from the Teaching tab.</p></div>}
          <div className="lr-list">
            {rows.map((c) => <CourseCard key={c.id} c={c} who={who[c.instructor_id]} onOpen={() => setOpenId(c.id)} />)}
          </div>
        </>
      )}
    </div>
  );
}
