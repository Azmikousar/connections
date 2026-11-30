import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus, X, Trash2, Pencil, ChevronUp, ChevronDown, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadImage } from '../../lib/upload';
import { safeUrl, setupError } from '../../lib/util';
import ImagePick from '../ImagePick.jsx';

export const learnError = (e) => setupError(e, 'Learning', 'phase11_learning.sql');

/* ---------- Lesson form ---------- */
function LessonForm({ course, initial, nextPos, onDone, onCancel }) {
  const [f, setF] = useState({ title: initial?.title || '', body: '', video_url: '', is_preview: !!initial?.is_preview });
  const [ready, setReady] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (!initial) return;
    supabase.from('lesson_content').select('*').eq('lesson_id', initial.id).maybeSingle().then(({ data }) => {
      setF((p) => ({ ...p, body: data?.body || '', video_url: data?.video_url || '' }));
      setReady(true);
    });
  }, [initial]);

  const submit = async (e) => {
    e.preventDefault();
    if (f.video_url.trim() && !safeUrl(f.video_url.trim())) return setErr('Enter a valid video link.');
    setBusy(true);
    setErr('');
    try {
      let id = initial?.id;
      if (initial) {
        const r = await supabase.from('lessons').update({ title: f.title.trim(), is_preview: f.is_preview }).eq('id', id);
        if (r.error) throw r.error;
      } else {
        const r = await supabase.from('lessons').insert({ course_id: course.id, title: f.title.trim(), is_preview: f.is_preview, position: nextPos }).select('id').single();
        if (r.error) throw r.error;
        id = r.data.id;
      }
      const c = await supabase.from('lesson_content').upsert({ lesson_id: id, course_id: course.id, body: f.body.trim() || null, video_url: f.video_url.trim() || null });
      if (c.error) throw c.error;
      onDone();
    } catch (ex) {
      setErr(learnError(ex));
      setBusy(false);
    }
  };

  return (
    <form className="d-pform" onSubmit={submit}>
      <div className="d-form-head">
        <h3>{initial ? 'Edit lesson' : 'New lesson'}</h3>
        <button type="button" className="d-icon" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      {!ready ? <p className="d-sub">Loading…</p> : (
        <>
          <label className="d-field"><span>Lesson title *</span>
            <input required maxLength={120} value={f.title} onChange={set('title')} placeholder="e.g. Getting started" /></label>
          <label className="d-field"><span>Video link (YouTube or any link)</span>
            <input value={f.video_url} onChange={set('video_url')} maxLength={300} placeholder="https://" /></label>
          <label className="d-field"><span>Lesson text</span>
            <textarea rows={8} value={f.body} onChange={set('body')} maxLength={20000} placeholder="Explain the lesson, add steps, links, notes…" /></label>
          <label className="d-check"><input type="checkbox" checked={f.is_preview} onChange={(e) => setF({ ...f, is_preview: e.target.checked })} /> Free preview (anyone can open this lesson)</label>
          {err && <p className="msg error">{err}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save lesson'}</button>
        </>
      )}
    </form>
  );
}

/* ---------- Course editor ---------- */
export default function CourseEditor({ course: initial, userId, onBack, onToast }) {
  const [course, setCourse] = useState(initial);
  const [f, setF] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    level: initial?.level || 'beginner',
    price: initial ? String(initial.price) : '0',
    published: initial ? initial.published : false,
  });
  const [cover, setCover] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [lessons, setLessons] = useState([]);
  const [learners, setLearners] = useState([]);
  const [lessonForm, setLessonForm] = useState(null); // null | 'new' | lesson
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const loadMore = useCallback(async () => {
    if (!course) return;
    const [l, e] = await Promise.all([
      supabase.from('lessons').select('*').eq('course_id', course.id).order('position').order('created_at'),
      supabase.from('enrollments').select('*').eq('course_id', course.id).order('created_at', { ascending: false }),
    ]);
    setLessons(l.data || []);
    setLearners(e.data || []);
  }, [course]);

  useEffect(() => { loadMore(); }, [loadMore]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const row = {
        title: f.title.trim(),
        description: f.description.trim() || null,
        level: f.level,
        price: Number(f.price) || 0,
        published: f.published,
      };
      if (cover) row.cover_url = await uploadImage(userId, 'course', cover, 1280);
      if (course) {
        const r = await supabase.from('courses').update(row).eq('id', course.id).select('*').single();
        if (r.error) throw r.error;
        setCourse(r.data);
        onToast('Course saved');
      } else {
        const r = await supabase.from('courses').insert({ ...row, instructor_id: userId }).select('*').single();
        if (r.error) throw r.error;
        setCourse(r.data);
        onToast('Course created. Now add lessons.');
      }
      setCover(null);
    } catch (ex) {
      setErr(learnError(ex));
    }
    setBusy(false);
  };

  const move = async (i, dir) => {
    const a = lessons[i];
    const b = lessons[i + dir];
    if (!b) return;
    // re-number so positions are always distinct
    const list = [...lessons];
    list[i] = b;
    list[i + dir] = a;
    await Promise.all(list.map((x, idx) => supabase.from('lessons').update({ position: idx }).eq('id', x.id)));
    loadMore();
  };

  const removeLesson = async (l) => {
    if (!window.confirm(`Delete lesson "${l.title}"?`)) return;
    await supabase.from('lessons').delete().eq('id', l.id);
    loadMore();
  };

  const approve = async (en) => {
    const { error } = await supabase.from('enrollments').update({ status: 'active' }).eq('id', en.id);
    if (error) setErr(learnError(error));
    loadMore();
  };
  const removeLearner = async (en) => {
    if (!window.confirm('Remove this learner?')) return;
    await supabase.from('enrollments').delete().eq('id', en.id);
    loadMore();
  };

  if (lessonForm)
    return (
      <LessonForm
        course={course}
        initial={lessonForm === 'new' ? null : lessonForm}
        nextPos={lessons.length}
        onCancel={() => setLessonForm(null)}
        onDone={() => { setLessonForm(null); loadMore(); }}
      />
    );

  return (
    <div>
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> My courses</button>
      <h2 className="d-title">{course ? 'Manage course' : 'New course'}</h2>

      <form className="d-pform" onSubmit={save}>
        <ImagePick label="Cover image" wide current={course?.cover_url} file={cover} onPick={setCover} />
        <label className="d-field"><span>Course title *</span>
          <input required minLength={3} maxLength={120} value={f.title} onChange={set('title')} placeholder="e.g. Start your online business" /></label>
        <label className="d-field"><span>Description</span>
          <textarea rows={4} maxLength={3000} value={f.description} onChange={set('description')} placeholder="What will learners get from this course?" /></label>
        <div className="d-two">
          <label className="d-field"><span>Level</span>
            <select value={f.level} onChange={set('level')}>
              <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
            </select></label>
          <label className="d-field"><span>Price (₹, 0 = free)</span>
            <input type="number" min="0" step="1" value={f.price} onChange={set('price')} /></label>
        </div>
        {Number(f.price) > 0 && <p className="d-note">Paid courses: learners request to enrol, you collect payment from them directly, then approve them below. Online payment is coming soon.</p>}
        <label className="d-check"><input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} /> Published (visible to everyone)</label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : course ? 'Save course' : 'Create course'}</button>
      </form>

      {course && (
        <>
          <h3 className="d-h">Lessons ({lessons.length})</h3>
          <button className="btn btn-primary d-cta left" onClick={() => setLessonForm('new')}><Plus size={18} /> Add lesson</button>
          <div className="d-list tight">
            {lessons.length === 0 && <p className="d-sub">No lessons yet.</p>}
            {lessons.map((l, i) => (
              <div className="d-card" key={l.id}>
                <span className="d-num">{i + 1}</span>
                <div className="d-card-main"><b>{l.title}</b>{l.is_preview && <small>Free preview</small>}</div>
                <div className="d-card-actions">
                  <button className="d-icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ChevronUp size={16} /></button>
                  <button className="d-icon" disabled={i === lessons.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ChevronDown size={16} /></button>
                  <button className="d-icon" onClick={() => setLessonForm(l)} aria-label="Edit lesson"><Pencil size={16} /></button>
                  <button className="d-icon" onClick={() => removeLesson(l)} aria-label="Delete lesson"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
          </div>

          <h3 className="d-h">Learners ({learners.filter((x) => x.status === 'active').length})</h3>
          <div className="d-list tight">
            {learners.length === 0 && <div className="d-empty"><Users size={22} /><p>No one has enrolled yet.</p></div>}
            {learners.map((en) => (
              <div className="d-card" key={en.id}>
                <div className="d-card-main">
                  <b>{en.user_name || 'Learner'} {en.status === 'pending' && <span className="d-status a-applied">Awaiting approval</span>}</b>
                  <small>{new Date(en.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
                </div>
                <div className="d-card-actions">
                  {en.status === 'pending' && <button className="btn btn-primary d-small" onClick={() => approve(en)}>Approve</button>}
                  <button className="d-icon" onClick={() => removeLearner(en)} aria-label="Remove learner"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
