import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Search, ArrowLeft, Bookmark, MapPin, X, Plus, Trash2, Users, Building2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { openConversation, chatError } from '../../lib/chat';
import { safeUrl, setupError } from '../../lib/util';

const TYPES = { full_time: 'Full-time', part_time: 'Part-time', contract: 'Contract', freelance: 'Freelance', internship: 'Internship' };
const MODES = { onsite: 'On-site', remote: 'Remote', hybrid: 'Hybrid' };
const APP_STATUS = { applied: 'Applied', shortlisted: 'Shortlisted', rejected: 'Not selected', hired: 'Hired' };
const fail = (e) => setupError(e, 'Jobs', 'phase10_jobs_events.sql');

function salary(j) {
  const f = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
  if (j.salary_min == null && j.salary_max == null) return null;
  if (j.salary_min != null && j.salary_max != null) return `${f(j.salary_min)} – ${f(j.salary_max)} / month`;
  return `${f(j.salary_min != null ? j.salary_min : j.salary_max)} / month`;
}

function Tags({ j }) {
  return (
    <div className="d-tags">
      <span className="d-tag">{TYPES[j.job_type]}</span>
      <span className="d-tag">{MODES[j.work_mode]}</span>
      {j.city && <span className="d-tag"><MapPin size={11} /> {j.city}</span>}
      {salary(j) && <span className="d-tag pay">{salary(j)}</span>}
    </div>
  );
}

function JobCard({ j, onOpen }) {
  return (
    <div className="d-card click" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <span className="d-card-ico">{j.business?.logo_url ? <img src={j.business.logo_url} alt="" /> : <Briefcase size={22} />}</span>
      <div className="d-card-main">
        <b>{j.title}</b>
        <small>{j.business?.name}</small>
        <Tags j={j} />
      </div>
    </div>
  );
}

/* ---------- Apply ---------- */
function ApplyModal({ job, user, name, onClose, onDone }) {
  const [f, setF] = useState({ contact: user.email || '', resume_link: '', cover_note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (f.resume_link.trim() && !safeUrl(f.resume_link.trim())) return setErr('Enter a valid link for your resume, e.g. a Google Drive link.');
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('job_applications').insert({
      job_id: job.id,
      applicant_id: user.id,
      applicant_name: name,
      contact: f.contact.trim() || null,
      resume_link: f.resume_link.trim() || null,
      cover_note: f.cover_note.trim() || null,
    });
    setBusy(false);
    if (error) setErr(fail(error));
    else onDone();
  };

  return (
    <div className="d-overlay center" onClick={onClose}>
      <form className="d-sheet form" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="d-sheet-head">
          <h3>Apply</h3>
          <button type="button" className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="d-sub">{job.title} · {job.business?.name}</p>
        <label className="d-field"><span>How can they reach you? *</span>
          <input required value={f.contact} onChange={set('contact')} maxLength={120} placeholder="Phone or email" /></label>
        <label className="d-field"><span>Resume link (optional)</span>
          <input value={f.resume_link} onChange={set('resume_link')} maxLength={300} placeholder="Google Drive / Dropbox / LinkedIn link" /></label>
        <label className="d-field"><span>Why are you a good fit?</span>
          <textarea rows={4} value={f.cover_note} onChange={set('cover_note')} maxLength={2000} /></label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</button>
      </form>
    </div>
  );
}

/* ---------- Job page ---------- */
function JobPage({ id, user, name, onBack, onOpenBusiness, onToast }) {
  const [job, setJob] = useState(null);
  const [saved, setSaved] = useState(false);
  const [mineApp, setMineApp] = useState(null);
  const [err, setErr] = useState('');
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('jobs')
      .select('*, business:businesses(id,name,logo_url,city,verified,owner_id)')
      .eq('id', id)
      .maybeSingle();
    if (error) return setErr(fail(error));
    if (!data) return setErr('This job is no longer available.');
    setJob(data);
    const [s, a] = await Promise.all([
      supabase.from('saved_jobs').select('job_id').eq('job_id', id).eq('user_id', user.id).maybeSingle(),
      supabase.from('job_applications').select('id,status').eq('job_id', id).eq('applicant_id', user.id).maybeSingle(),
    ]);
    setSaved(!!s.data);
    setMineApp(a.data || null);
  }, [id, user.id]);

  useEffect(() => { load(); }, [load]);

  const toggleSave = async () => {
    if (saved) await supabase.from('saved_jobs').delete().eq('job_id', id).eq('user_id', user.id);
    else await supabase.from('saved_jobs').insert({ job_id: id, user_id: user.id });
    setSaved(!saved);
  };

  if (err) return <div><button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Jobs</button><p className="msg error">{err}</p></div>;
  if (!job) return <p className="d-sub">Loading…</p>;

  const mine = job.business?.owner_id === user.id;

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Jobs</button>
      <h2 className="d-title">{job.title}</h2>
      <Tags j={job} />
      {job.status === 'closed' && <p className="msg info">This job is closed.</p>}
      {job.business && (
        <button className="d-seller" onClick={() => onOpenBusiness(job.business.id)}>
          <span className="d-card-ico">{job.business.logo_url ? <img src={job.business.logo_url} alt="" /> : <Building2 size={20} />}</span>
          <span><small>Employer</small><b>{job.business.name}</b></span>
        </button>
      )}
      {job.description && <p className="d-prod-desc">{job.description}</p>}

      {mine ? (
        <p className="msg info">This is your job. Manage applicants under Jobs → My jobs.</p>
      ) : (
        <div className="d-buy">
          {mineApp ? (
            <p className="msg info">You applied · status: <b>{APP_STATUS[mineApp.status]}</b></p>
          ) : (
            <button className="btn btn-primary" disabled={job.status !== 'open'} onClick={() => setApplying(true)}>Apply now</button>
          )}
          <button className="btn btn-outline" onClick={toggleSave}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}</button>
        </div>
      )}

      {applying && (
        <ApplyModal job={job} user={user} name={name} onClose={() => setApplying(false)} onDone={() => { setApplying(false); onToast('Application sent'); load(); }} />
      )}
    </div>
  );
}

/* ---------- Post / edit job ---------- */
function JobForm({ businesses, initial, onDone, onCancel }) {
  const [f, setF] = useState({
    business_id: initial?.business_id || businesses[0]?.id || '',
    title: initial?.title || '',
    description: initial?.description || '',
    job_type: initial?.job_type || 'full_time',
    work_mode: initial?.work_mode || 'onsite',
    city: initial?.city || '',
    salary_min: initial?.salary_min != null ? String(initial.salary_min) : '',
    salary_max: initial?.salary_max != null ? String(initial.salary_max) : '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const row = {
      business_id: f.business_id,
      title: f.title.trim(),
      description: f.description.trim() || null,
      job_type: f.job_type,
      work_mode: f.work_mode,
      city: f.city.trim() || null,
      salary_min: f.salary_min === '' ? null : Number(f.salary_min),
      salary_max: f.salary_max === '' ? null : Number(f.salary_max),
    };
    const { error } = initial ? await supabase.from('jobs').update(row).eq('id', initial.id) : await supabase.from('jobs').insert(row);
    setBusy(false);
    if (error) setErr(fail(error));
    else onDone();
  };

  return (
    <form className="d-pform" onSubmit={submit}>
      <div className="d-form-head">
        <h3>{initial ? 'Edit job' : 'Post a job'}</h3>
        <button type="button" className="d-icon" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      {!initial && (
        <label className="d-field"><span>Business *</span>
          <select required value={f.business_id} onChange={set('business_id')}>
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select></label>
      )}
      <label className="d-field"><span>Job title *</span>
        <input required minLength={3} maxLength={120} value={f.title} onChange={set('title')} placeholder="e.g. Sales executive" /></label>
      <label className="d-field"><span>Description</span>
        <textarea rows={5} maxLength={4000} value={f.description} onChange={set('description')} placeholder="Responsibilities, requirements, benefits…" /></label>
      <div className="d-two">
        <label className="d-field"><span>Type</span>
          <select value={f.job_type} onChange={set('job_type')}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="d-field"><span>Work mode</span>
          <select value={f.work_mode} onChange={set('work_mode')}>{Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label className="d-field"><span>City</span>
        <input value={f.city} onChange={set('city')} placeholder="e.g. Hyderabad" /></label>
      <div className="d-two">
        <label className="d-field"><span>Pay from (₹ / month)</span>
          <input type="number" min="0" value={f.salary_min} onChange={set('salary_min')} /></label>
        <label className="d-field"><span>Pay up to (₹ / month)</span>
          <input type="number" min="0" value={f.salary_max} onChange={set('salary_max')} /></label>
      </div>
      {err && <p className="msg error">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Post job'}</button>
    </form>
  );
}

/* ---------- Applicants of one job ---------- */
function Applicants({ job, business, user, onBack, onChat }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('job_applications').select('*').eq('job_id', job.id).order('created_at', { ascending: false });
    setLoading(false);
    if (error) setErr(fail(error));
    else { setErr(''); setRows(data || []); }
  }, [job.id]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (a, status) => {
    const { error } = await supabase.from('job_applications').update({ status }).eq('id', a.id);
    if (error) setErr(fail(error));
    else load();
  };

  const chat = async (a) => {
    try {
      onChat(await openConversation({ businessId: business.id, ownerId: user.id, customerId: a.applicant_id, customerName: a.applicant_name }));
    } catch (e) {
      setErr(chatError(e));
    }
  };

  const contactHref = (c) => (!c ? null : c.includes('@') ? `mailto:${c}` : /^[+\d][\d\s()+-]{6,}$/.test(c) ? `tel:${c.replace(/[^+\d]/g, '')}` : null);

  return (
    <div>
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> My jobs</button>
      <h2 className="d-title">Applicants</h2>
      <p className="d-sub">{job.title} · {business.name}</p>
      {err && <p className="msg error">{err}</p>}
      <div className="d-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && <div className="d-empty"><Users size={22} /><p>No applications yet.</p></div>}
        {rows.map((a) => {
          const href = contactHref(a.contact);
          const resume = safeUrl(a.resume_link);
          return (
            <div className="d-card col" key={a.id}>
              <div className="d-card-main">
                <b>{a.applicant_name || 'Applicant'} <span className={`d-status a-${a.status}`}>{APP_STATUS[a.status]}</span></b>
                <small>{new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
                {a.cover_note && <p>{a.cover_note}</p>}
                {a.contact && (href ? <a className="d-link" href={href}>{a.contact}</a> : <small>{a.contact}</small>)}
                {resume && <a className="d-link" href={resume} target="_blank" rel="noopener noreferrer">View resume</a>}
              </div>
              <div className="d-card-actions wrap">
                <button className="btn btn-outline d-small" onClick={() => chat(a)}>Chat</button>
                {a.status !== 'shortlisted' && <button className="btn btn-outline d-small" onClick={() => setStatus(a, 'shortlisted')}>Shortlist</button>}
                {a.status !== 'hired' && <button className="btn btn-primary d-small" onClick={() => setStatus(a, 'hired')}>Hire</button>}
                {a.status !== 'rejected' && <button className="btn btn-outline d-small" onClick={() => setStatus(a, 'rejected')}>Reject</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- My jobs (employer) ---------- */
function ManageJobs({ user, startNew, onChat }) {
  const [biz, setBiz] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [form, setForm] = useState(startNew ? 'new' : null);
  const [viewing, setViewing] = useState(null);

  const load = useCallback(async () => {
    const b = await supabase.from('businesses').select('id,name,owner_id').eq('owner_id', user.id).order('created_at');
    if (b.error) { setLoading(false); return setErr(fail(b.error)); }
    setBiz(b.data || []);
    if (!b.data || !b.data.length) { setLoading(false); return setJobs([]); }
    const j = await supabase.from('jobs').select('*').in('business_id', b.data.map((x) => x.id)).order('created_at', { ascending: false });
    setLoading(false);
    if (j.error) return setErr(fail(j.error));
    setErr('');
    setJobs(j.data || []);
    if (j.data && j.data.length) {
      const a = await supabase.from('job_applications').select('job_id,status').in('job_id', j.data.map((x) => x.id));
      const c = {};
      (a.data || []).forEach((r) => { c[r.job_id] = c[r.job_id] || { all: 0, fresh: 0 }; c[r.job_id].all += 1; if (r.status === 'applied') c[r.job_id].fresh += 1; });
      setCounts(c);
    }
  }, [user.id]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (j) => {
    await supabase.from('jobs').update({ status: j.status === 'open' ? 'closed' : 'open' }).eq('id', j.id);
    load();
  };
  const remove = async (j) => {
    if (!window.confirm(`Delete "${j.title}" and its applications?`)) return;
    await supabase.from('jobs').delete().eq('id', j.id);
    load();
  };

  const bizOf = (id) => biz.find((b) => b.id === id);

  if (viewing) return <Applicants job={viewing} business={bizOf(viewing.business_id)} user={user} onBack={() => { setViewing(null); load(); }} onChat={onChat} />;
  if (form) return <JobForm businesses={biz} initial={form === 'new' ? null : form} onCancel={() => setForm(null)} onDone={() => { setForm(null); load(); }} />;

  return (
    <div>
      {err && <p className="msg error">{err}</p>}
      {!loading && biz.length === 0 && !err && (
        <div className="d-empty"><Building2 size={22} /><p>Create a business first (My Business) to post jobs.</p></div>
      )}
      {biz.length > 0 && <button className="btn btn-primary d-cta left" onClick={() => setForm('new')}><Plus size={18} /> Post a job</button>}
      <div className="d-list">
        {loading && <p className="d-sub">Loading…</p>}
        {jobs.map((j) => (
          <div className={`d-card col ${j.status === 'open' ? '' : 'off'}`} key={j.id}>
            <div className="d-card-main">
              <b>{j.title} <span className={`d-status ${j.status === 'open' ? 'a-hired' : 'a-rejected'}`}>{j.status}</span></b>
              <small>{bizOf(j.business_id)?.name}</small>
              <Tags j={j} />
            </div>
            <div className="d-card-actions wrap">
              <button className="btn btn-primary d-small" onClick={() => setViewing(j)}>
                Applicants ({(counts[j.id] && counts[j.id].all) || 0}{counts[j.id] && counts[j.id].fresh ? `, ${counts[j.id].fresh} new` : ''})
              </button>
              <button className="btn btn-outline d-small" onClick={() => setForm(j)}>Edit</button>
              <button className="btn btn-outline d-small" onClick={() => toggle(j)}>{j.status === 'open' ? 'Close' : 'Reopen'}</button>
              <button className="d-icon" onClick={() => remove(j)} aria-label="Delete job"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Saved / Applied ---------- */
function SavedJobs({ user, onOpen }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    supabase.from('saved_jobs').select('job:jobs(*, business:businesses(id,name,logo_url))').eq('user_id', user.id).order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setErr(fail(error)) : setRows((data || []).map((r) => r.job).filter(Boolean))));
  }, [user.id]);
  return (
    <div className="d-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><Bookmark size={22} /><p>No saved jobs yet.</p></div>}
      {(rows || []).map((j) => <JobCard key={j.id} j={j} onOpen={() => onOpen(j.id)} />)}
    </div>
  );
}

function Applied({ user, onOpen }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    supabase.from('job_applications').select('id,status,created_at,job:jobs(id,title,business:businesses(name))').eq('applicant_id', user.id).order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setErr(fail(error)) : setRows(data || [])));
  }, [user.id]);
  useEffect(load, [load]);
  const withdraw = async (a) => {
    if (!window.confirm('Withdraw this application?')) return;
    await supabase.from('job_applications').delete().eq('id', a.id);
    load();
  };
  return (
    <div className="d-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>You have not applied to any jobs yet.</p></div>}
      {(rows || []).map((a) => (
        <div className="d-card col" key={a.id}>
          <div className="d-card-main">
            <b>{a.job?.title || 'Job removed'} <span className={`d-status a-${a.status}`}>{APP_STATUS[a.status]}</span></b>
            <small>{a.job?.business?.name} · {new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
          </div>
          <div className="d-card-actions wrap">
            {a.job && <button className="btn btn-outline d-small" onClick={() => onOpen(a.job.id)}>View job</button>}
            {a.status === 'applied' && <button className="btn btn-outline d-small" onClick={() => withdraw(a)}>Withdraw</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
export default function JobsView({ user, name, intent, onOpenBusiness, onChat, onToast }) {
  const [tab, setTab] = useState(intent && intent.post ? 'manage' : (intent && intent.tab) || 'browse');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [remote, setRemote] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if (tab !== 'browse') return undefined;
    setLoading(true);
    const t = setTimeout(async () => {
      let query = supabase.from('jobs').select('*, business:businesses(id,name,logo_url)').eq('status', 'open').order('created_at', { ascending: false }).limit(60);
      const term = q.trim().replace(/[%,()]/g, ' ');
      if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,city.ilike.%${term}%`);
      if (type) query = query.eq('job_type', type);
      if (remote) query = query.eq('work_mode', 'remote');
      const { data, error } = await query;
      setLoading(false);
      if (error) setErr(fail(error));
      else { setErr(''); setRows(data || []); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, type, remote, tab]);

  if (openId) return <JobPage id={openId} user={user} name={name} onBack={() => setOpenId(null)} onOpenBusiness={onOpenBusiness} onToast={onToast} />;

  return (
    <div>
      <h2 className="d-title">Jobs & Careers</h2>
      <p className="d-sub">Find work, or hire people for your business.</p>

      <div className="d-tabsbar" role="tablist">
        {[['browse', 'Browse'], ['saved', 'Saved'], ['applied', 'Applied'], ['manage', 'My jobs']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'saved' && <SavedJobs user={user} onOpen={setOpenId} />}
      {tab === 'applied' && <Applied user={user} onOpen={setOpenId} />}
      {tab === 'manage' && <ManageJobs user={user} startNew={!!(intent && intent.post)} onChat={onChat} />}
      {tab === 'browse' && (
        <>
          <label className="d-search">
            <Search size={18} />
            <input placeholder="Search jobs, skills or city…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="d-chips">
            <button className={`d-chip ${remote ? 'on' : ''}`} onClick={() => setRemote(!remote)}>Remote</button>
            {Object.entries(TYPES).map(([k, v]) => (
              <button key={k} className={`d-chip ${type === k ? 'on' : ''}`} onClick={() => setType(type === k ? '' : k)}>{v}</button>
            ))}
          </div>
          {err && <p className="msg error d-gap">{err}</p>}
          {loading && <p className="d-sub d-gap">Loading…</p>}
          {!loading && !err && rows.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>No jobs found. Employers can post jobs from the Create button or the My jobs tab.</p></div>}
          <div className="d-list">
            {rows.map((j) => <JobCard key={j.id} j={j} onOpen={() => setOpenId(j.id)} />)}
          </div>
        </>
      )}
    </div>
  );
}
