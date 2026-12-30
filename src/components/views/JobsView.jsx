import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Search, ArrowLeft, Bookmark, MapPin, X, Plus, Trash2, Pencil, Users, Building2, Home, Clock, FileText, Laptop, GraduationCap, SlidersHorizontal, CheckCircle2, User, Wallet, ArrowRight, Send, Tag, ChevronRight, ChevronDown, LayoutGrid, Rocket } from 'lucide-react';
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

function JobCard({ j, onOpen, saved, onSave }) {
  const pay = salary(j);
  return (
    <article className="jb-card">
      <div className="jb-card-top">
        {j.business?.logo_url ? <button type="button" className="jb-logo" onClick={onOpen} aria-label="View job details"><img src={j.business.logo_url} alt="" /></button> : <span />}
        {onSave && <button className={`jb-save ${saved ? 'on' : ''}`} onClick={() => onSave(j.id)} aria-label={saved ? 'Unsave' : 'Save'}><Bookmark size={18} fill={saved ? 'currentColor' : 'none'} /></button>}
      </div>
      <h3 onClick={onOpen}>{j.title}</h3>
      <p className="jb-co"><Building2 size={16} /> {j.business?.name}</p>
      <div className="jb-tags">
        <span><Clock size={14} /> {TYPES[j.job_type]}</span>
        <span><MapPin size={14} /> {MODES[j.work_mode]}</span>
        {j.city && <span><MapPin size={14} /> {j.city}</span>}
      </div>
      {j.description && <p className="jb-desc">{j.description}</p>}
      <div className="jb-foot">
        {pay ? <span className="jb-pay"><Wallet size={17} /> {pay}</span> : <span className="jb-pay none">Pay not disclosed</span>}
        <button className="jb-apply" onClick={onOpen}>Apply Now <ArrowRight size={16} /></button>
      </div>
    </article>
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
const TYPE_ICON = { full_time: Briefcase, part_time: Clock, contract: FileText, freelance: Laptop, internship: GraduationCap };

function JobForm({ businesses, initial, onDone, onCancel, collapsed, onToggle }) {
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
    <form className="jb-form" onSubmit={submit}>
      <div className="jb-form-head" onClick={onToggle} role={onToggle ? 'button' : undefined}>
        <span className="jb-plus">{initial ? <FileText size={24} /> : <Plus size={28} />}</span>
        <div><h3>{initial ? 'Edit Job' : 'Post a Job'}</h3><p>{initial ? 'Update your job opening' : 'Share your job opening with our community'}</p></div>
        {onToggle && <span className="jb-chev">{collapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}</span>}
        {onCancel && <button type="button" className="jb-chev" onClick={onCancel} aria-label="Close"><X size={18} /></button>}
      </div>
      {!collapsed && (
        <>
          {!initial && (
            <label className="jb-field"><span><Briefcase size={16} /> Business *</span>
              <div className="jb-input"><Building2 size={18} />
                <select required value={f.business_id} onChange={set('business_id')}>
                  {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select></div></label>
          )}
          <label className="jb-field"><span><Tag size={16} /> Job Title *</span>
            <div className="jb-input"><Briefcase size={18} />
              <input required minLength={3} maxLength={120} value={f.title} onChange={set('title')} placeholder="e.g. Sales Executive" /></div></label>
          <label className="jb-field"><span><FileText size={16} /> Description</span>
            <div className="jb-input area"><textarea rows={4} maxLength={4000} value={f.description} onChange={set('description')} placeholder="Add job details, responsibilities and benefits…" /></div></label>
          <div className="jb-field"><span><LayoutGrid size={16} /> Job Type</span>
            <div className="jb-pills">
              {Object.entries(TYPES).map(([k, v]) => {
                const Ic = TYPE_ICON[k];
                return <button type="button" key={k} className={f.job_type === k ? 'on' : ''} onClick={() => setF({ ...f, job_type: k })}><Ic size={15} /> {v}</button>;
              })}
            </div></div>
          <div className="jb-field"><span><Home size={16} /> Work Mode</span>
            <div className="jb-pills">
              {Object.entries(MODES).map(([k, v]) => <button type="button" key={k} className={f.work_mode === k ? 'on' : ''} onClick={() => setF({ ...f, work_mode: k })}>{v}</button>)}
            </div></div>
          <label className="jb-field"><span><MapPin size={16} /> City</span>
            <div className="jb-input"><MapPin size={18} /><input value={f.city} onChange={set('city')} placeholder="e.g. Hyderabad" /></div></label>
          <div className="jb-two">
            <label className="jb-field"><span><Wallet size={16} /> Pay from (₹/month)</span>
              <div className="jb-input"><input type="number" min="0" value={f.salary_min} onChange={set('salary_min')} placeholder="0" /></div></label>
            <label className="jb-field"><span><Wallet size={16} /> Pay up to (₹/month)</span>
              <div className="jb-input"><input type="number" min="0" value={f.salary_max} onChange={set('salary_max')} placeholder="0" /></div></label>
          </div>
          {err && <p className="msg error">{err}</p>}
          <button className="jb-post" disabled={busy}><Send size={19} /> {busy ? 'Saving…' : initial ? 'Save changes' : 'Post Job'}</button>
        </>
      )}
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
    <div className="jb">
      <button className="jb-back" onClick={onBack}><ArrowLeft size={16} /> My jobs</button>
      <h2 className="jb-h">Applicants</h2>
      <p className="d-sub">{job.title} · {business.name}</p>
      {err && <p className="msg error">{err}</p>}
      <div className="jb-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && <div className="d-empty"><Users size={22} /><p>No applications yet.</p></div>}
        {rows.map((a) => {
          const href = contactHref(a.contact);
          const resume = safeUrl(a.resume_link);
          return (
            <div className="jb-my" key={a.id}>
              <div className="jb-my-head">
                <span className="jb-logo big"><User size={26} /></span>
                <div>
                  <h3>{a.applicant_name || 'Applicant'}</h3>
                  <p>{new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                  <em className={`jb-st a-${a.status}`}>{APP_STATUS[a.status]}</em>
                </div>
              </div>
              {a.cover_note && <p className="jb-desc full">{a.cover_note}</p>}
              <div className="jb-tags">
                {a.contact && (href ? <a href={href}><Send size={14} /> {a.contact}</a> : <span>{a.contact}</span>)}
                {resume && <a href={resume} target="_blank" rel="noopener noreferrer"><FileText size={14} /> View resume</a>}
              </div>
              <button className="jb-wide solid" onClick={() => chat(a)}><Send size={17} /> Chat</button>
              {a.status !== 'shortlisted' && <button className="jb-wide" onClick={() => setStatus(a, 'shortlisted')}><CheckCircle2 size={17} /> Shortlist</button>}
              {a.status !== 'hired' && <button className="jb-wide" onClick={() => setStatus(a, 'hired')}><Users size={17} /> Hire</button>}
              {a.status !== 'rejected' && <button className="jb-wide" onClick={() => setStatus(a, 'rejected')}><X size={18} /> Reject</button>}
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
  const [collapsed, setCollapsed] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(async () => {
    const b = await supabase.from('businesses').select('id,name,owner_id,logo_url').eq('owner_id', user.id).order('created_at');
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
  if (form && form !== 'new') return <JobForm businesses={biz} initial={form} onCancel={() => setForm(null)} onDone={() => { setForm(null); load(); }} />;

  return (
    <div className="jb-manage">
      {err && <p className="msg error">{err}</p>}
      {!loading && biz.length === 0 && !err && (
        <div className="d-empty"><Building2 size={22} /><p>Create a business first (My Business) to post jobs.</p></div>
      )}
      {biz.length > 0 && (
        <JobForm key={formKey} businesses={biz} collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)}
          onDone={() => { setFormKey(formKey + 1); load(); }} />
      )}
      <div className="jb-mylist">
        {loading && <p className="d-sub">Loading…</p>}
        {jobs.map((j) => (
          <div className={`jb-my ${j.status === 'open' ? '' : 'off'}`} key={j.id}>
            <div className="jb-my-head">
              <span className="jb-logo big">{bizOf(j.business_id)?.logo_url ? <img src={bizOf(j.business_id).logo_url} alt="" /> : <Briefcase size={26} />}</span>
              <div>
                <h3>{j.title}</h3>
                <p>{bizOf(j.business_id)?.name}</p>
                {j.status !== 'open' && <em className="jb-closed">Closed</em>}
              </div>
            </div>
            <div className="jb-tags">
              <span><Briefcase size={14} /> {TYPES[j.job_type]}</span>
              <span><MapPin size={14} /> {MODES[j.work_mode]}</span>
              {j.city && <span><Building2 size={14} /> {j.city}</span>}
            </div>
            {salary(j) && <span className="jb-paygreen">{salary(j)}</span>}
            <button className="jb-wide solid" onClick={() => setViewing(j)}>
              <Users size={19} /> Applicants ({(counts[j.id] && counts[j.id].all) || 0}{counts[j.id] && counts[j.id].fresh ? `, ${counts[j.id].fresh} new` : ''})
            </button>
            <button className="jb-wide" onClick={() => setForm(j)}><Pencil size={17} /> Edit</button>
            <button className="jb-wide" onClick={() => toggle(j)}>{j.status === 'open' ? <><X size={18} /> Close</> : <><Rocket size={17} /> Reopen</>}</button>
            <button className="jb-trash" onClick={() => remove(j)} aria-label="Delete job"><Trash2 size={18} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Saved / Applied ---------- */
function SavedJobs({ user, onOpen, onSave, savedIds }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    supabase.from('saved_jobs').select('job:jobs(*, business:businesses(id,name,logo_url))').eq('user_id', user.id).order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setErr(fail(error)) : setRows((data || []).map((r) => r.job).filter(Boolean))));
  }, [user.id]);
  return (
    <div className="jb-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><Bookmark size={22} /><p>No saved jobs yet.</p></div>}
      {(rows || []).map((j) => <JobCard key={j.id} j={j} onOpen={() => onOpen(j.id)} saved={savedIds.has(j.id)} onSave={onSave} />)}
    </div>
  );
}

function Applied({ user, onOpen }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    supabase.from('job_applications').select('id,status,created_at,job:jobs(id,title,job_type,work_mode,city,business:businesses(name,logo_url))').eq('applicant_id', user.id).order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setErr(fail(error)) : setRows(data || [])));
  }, [user.id]);
  useEffect(load, [load]);
  const withdraw = async (a) => {
    if (!window.confirm('Withdraw this application?')) return;
    await supabase.from('job_applications').delete().eq('id', a.id);
    load();
  };
  return (
    <div className="jb-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>You have not applied to any jobs yet.</p></div>}
      {(rows || []).map((a) => (
        <div className="jb-my" key={a.id}>
          <div className="jb-my-head">
            <span className="jb-logo big">{a.job?.business?.logo_url ? <img src={a.job.business.logo_url} alt="" /> : <Briefcase size={26} />}</span>
            <div>
              <h3>{a.job?.title || 'Job removed'}</h3>
              <p>{a.job?.business?.name}</p>
              <em className={`jb-st a-${a.status}`}>{APP_STATUS[a.status]}</em>
            </div>
          </div>
          {a.job && (
            <div className="jb-tags">
              {a.job.job_type && <span><Briefcase size={14} /> {TYPES[a.job.job_type]}</span>}
              {a.job.work_mode && <span><MapPin size={14} /> {MODES[a.job.work_mode]}</span>}
              {a.job.city && <span><Building2 size={14} /> {a.job.city}</span>}
            </div>
          )}
          <small className="jb-date">Applied on {new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
          {a.job && <button className="jb-wide solid" onClick={() => onOpen(a.job.id)}><Briefcase size={18} /> View job</button>}
          {a.status === 'applied' && <button className="jb-wide" onClick={() => withdraw(a)}><X size={18} /> Withdraw</button>}
        </div>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
const CHIPS = [['', 'All', null], ['remote', 'Remote', Home], ['full_time', 'Full-time', Clock], ['part_time', 'Part-time', Briefcase], ['contract', 'Contract', FileText], ['freelance', 'Freelance', Laptop], ['internship', 'Internship', GraduationCap]];

function HeroArt() {
  return (
    <svg viewBox="0 0 170 150" className="jb-art" aria-hidden="true">
      <ellipse cx="85" cy="138" rx="60" ry="7" fill="rgba(124,58,237,0.18)" />
      <path d="M60 52v-10a10 10 0 0 1 10-10h24a10 10 0 0 1 10 10v10" fill="none" stroke="#5b21b6" strokeWidth="9" strokeLinecap="round" />
      <rect x="28" y="50" width="104" height="76" rx="14" fill="#7c3aed" />
      <path d="M28 82h104" stroke="#5b21b6" strokeWidth="5" />
      <rect x="71" y="74" width="18" height="20" rx="4" fill="#ede4ff" />
      <rect x="96" y="62" width="62" height="70" rx="10" fill="#fff" transform="rotate(6 127 97)" />
      <circle cx="118" cy="82" r="7" fill="#7c3aed" /><path d="M106 102q12-14 24 0z" fill="#7c3aed" />
      <path d="M132 80h18M132 90h18M110 112h40" stroke="#c4b5fd" strokeWidth="4" strokeLinecap="round" />
      <circle cx="140" cy="116" r="14" fill="rgba(255,255,255,0.35)" stroke="#4c1d95" strokeWidth="5" />
      <path d="M150 126l12 12" stroke="#4c1d95" strokeWidth="7" strokeLinecap="round" />
      <path d="M118 14l-6-10M130 20l8-8M104 20l-10-6" stroke="#6d28d9" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export default function JobsView({ user, name, intent, onOpenBusiness, onChat, onToast }) {
  const [tab, setTab] = useState(intent && intent.post ? 'manage' : (intent && intent.tab) || 'browse');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [mode, setMode] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [rows, setRows] = useState([]);
  const [savedIds, setSavedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    supabase.from('saved_jobs').select('job_id').eq('user_id', user.id).then(({ data }) => setSavedIds(new Set((data || []).map((r) => r.job_id))));
  }, [user.id, tab]);

  const toggleSave = async (id) => {
    const next = new Set(savedIds);
    if (next.has(id)) { next.delete(id); await supabase.from('saved_jobs').delete().eq('job_id', id).eq('user_id', user.id); }
    else { next.add(id); await supabase.from('saved_jobs').insert({ job_id: id, user_id: user.id }); }
    setSavedIds(next);
  };

  useEffect(() => {
    if (tab !== 'browse') return undefined;
    setLoading(true);
    const t = setTimeout(async () => {
      let query = supabase.from('jobs').select('*, business:businesses(id,name,logo_url)').eq('status', 'open').order('created_at', { ascending: false }).limit(60);
      const term = q.trim().replace(/[%,()]/g, ' ');
      if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,city.ilike.%${term}%`);
      if (type) query = query.eq('job_type', type);
      if (mode) query = query.eq('work_mode', mode);
      const { data, error } = await query;
      setLoading(false);
      if (error) setErr(fail(error));
      else { setErr(''); setRows(data || []); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, type, mode, tab]);

  if (openId) return <JobPage id={openId} user={user} name={name} onBack={() => setOpenId(null)} onOpenBusiness={onOpenBusiness} onToast={onToast} />;

  const pick = (k) => {
    if (k === '') { setType(''); setMode(''); }
    else if (k === 'remote') { setMode(mode === 'remote' ? '' : 'remote'); }
    else setType(type === k ? '' : k);
  };
  const isOn = (k) => (k === '' ? !type && !mode : k === 'remote' ? mode === 'remote' : type === k);

  return (
    <div className="jb">
      <section className="jb-hero">
        <div>
          <h1><span>Jobs &amp;</span><b>Careers</b></h1>
          <p>Find work, or hire people for your business.</p>
          <i aria-hidden="true" />
        </div>
        <HeroArt />
      </section>

      <div className="jb-tabs" role="tablist">
        {[['browse', 'Browse', Briefcase], ['saved', 'Saved', Bookmark], ['applied', 'Applied', CheckCircle2], ['manage', 'My Jobs', Rocket]].map(([id, label, Ic]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}><Ic size={16} /> {label}</button>
        ))}
      </div>

      {tab === 'saved' && <SavedJobs user={user} onOpen={setOpenId} onSave={toggleSave} savedIds={savedIds} />}
      {tab === 'applied' && <Applied user={user} onOpen={setOpenId} />}
      {tab === 'manage' && <ManageJobs user={user} startNew={!!(intent && intent.post)} onChat={onChat} />}
      {tab === 'browse' && (
        <>
          <div className="jb-searchrow">
            <label className="jb-search">
              <Search size={20} />
              <input placeholder="Search jobs, skills or city…" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <button className={`jb-filter ${showFilter || (mode && mode !== 'remote') ? 'on' : ''}`} onClick={() => setShowFilter(!showFilter)} aria-label="Filters"><SlidersHorizontal size={20} /></button>
          </div>
          {showFilter && (
            <div className="jb-chips mode">
              {Object.entries(MODES).map(([k, v]) => (
                <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(mode === k ? '' : k)}>{v}</button>
              ))}
            </div>
          )}
          <div className="jb-chips">
            {CHIPS.map(([k, label, Ic]) => (
              <button key={k || 'all'} className={isOn(k) ? 'on' : ''} onClick={() => pick(k)}>{Ic && <Ic size={16} />} {label}</button>
            ))}
          </div>
          {err && <p className="msg error d-gap">{err}</p>}
          {loading && <p className="d-sub d-gap">Loading…</p>}
          {!loading && !err && rows.length === 0 && <div className="d-empty"><Briefcase size={22} /><p>No jobs found. Employers can post jobs from the Create button or the My Jobs tab.</p></div>}
          <div className="jb-list">
            {rows.map((j) => <JobCard key={j.id} j={j} onOpen={() => setOpenId(j.id)} saved={savedIds.has(j.id)} onSave={toggleSave} />)}
          </div>
        </>
      )}
    </div>
  );
}