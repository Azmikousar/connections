import { useCallback, useEffect, useState } from 'react';
import { Target, Inbox, TrendingUp, Users, Star, CheckCircle2, Plus, Briefcase, Mail, Phone, CalendarDays, MessageCircle, MoreVertical, ArrowRight } from 'lucide-react';
import Avatar from '../Avatar.jsx';
import { supabase } from '../../lib/supabase';
import { openConversation, chatError } from '../../lib/chat';

export const STAGES = [
  ['new', 'New'],
  ['contacted', 'Contacted'],
  ['qualified', 'Qualified'],
  ['converted', 'Converted'],
  ['lost', 'Lost'],
];
// older rows used "closed"; treat as lost
const norm = (s) => (s === 'closed' ? 'lost' : s);

const today = () => new Date().toISOString().slice(0, 10);

function leadError(error) {
  const m = (error && error.message) || '';
  if (/does not exist|schema cache|relation|column/i.test(m)) return 'Leads are not set up yet. Run supabase/phase9_leads_analytics.sql in the Supabase SQL Editor.';
  return m || 'Something went wrong.';
}

function LeadCard({ lead, business, photo, onSaved, onChat, onError }) {
  const [note, setNote] = useState(lead.owner_note || '');
  const [follow, setFollow] = useState(lead.follow_up_at || '');
  const [open, setOpen] = useState(false);
  const st = norm(lead.status);
  const overdue = follow && follow < today() && !['converted', 'lost', 'closed'].includes(lead.status);

  const patch = async (p) => {
    const { error } = await supabase.from('enquiries').update(p).eq('id', lead.id);
    if (error) onError(leadError(error));
    else onSaved();
  };

  const reply = async () => {
    try {
      onChat(await openConversation({ businessId: business.id, ownerId: business.owner_id, customerId: lead.sender_id, customerName: lead.sender_name }));
    } catch (e) {
      onError(chatError(e));
    }
  };

  const c = lead.sender_contact;
  const isMail = !!c && c.includes('@');
  const isTel = !!c && !isMail && /^[+\d][\d\s()+-]{6,}$/.test(c);
  const href = isMail ? `mailto:${c}` : isTel ? `tel:${c.replace(/[^+\d]/g, '')}` : null;
  const fdate = follow ? new Date(`${follow}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

  return (
    <article className={`ld-card ${overdue ? 'overdue' : ''}`}>
      <div className="ld-row">
        <span className="ld-ava"><Avatar url={photo || null} name={lead.sender_name || 'Someone'} /></span>
        <div className="ld-main">
          <div className="ld-head">
            <h3>{lead.sender_name || 'Someone'}</h3>
            <span className={`ld-pill s-${st}`}><i /> {STAGES.find((x) => x[0] === st)?.[1] || st}</span>
            <button className="ld-more" onClick={() => setOpen(!open)} aria-label="Edit lead" aria-expanded={open}><MoreVertical size={18} /></button>
          </div>
          <p className="ld-line"><Briefcase size={14} /> {lead.service?.title || business.name}</p>
          {c && <p className="ld-line">{isMail ? <Mail size={14} /> : <Phone size={14} />} {href ? <a href={href}>{c}</a> : c}</p>}
          {lead.message && <p className="ld-msg">{lead.message}</p>}
        </div>
      </div>
      <div className="ld-foot">
        {fdate ? <span className={`ld-follow ${overdue ? 'late' : ''}`}><CalendarDays size={14} /> {overdue ? 'Overdue' : 'Follow up'}: {fdate}</span> : <span className="ld-follow none"><CalendarDays size={14} /> {new Date(lead.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {business.name}</span>}
        <span className="ld-acts">
          <button className="ld-chat" onClick={reply}><MessageCircle size={15} /> Chat</button>
          {href && <a className="ld-call" href={href} aria-label={isMail ? 'Email' : 'Call'}>{isMail ? <Mail size={15} /> : <Phone size={15} />}</a>}
        </span>
      </div>
      {open && (
        <div className="ld-edit">
          <div className="d-lead-edit">
            <select className="d-select" value={st} onChange={(e) => patch({ status: e.target.value })} aria-label="Stage">
              {STAGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <label className="d-follow">
              <span>{overdue ? 'Follow-up overdue' : 'Follow up on'}</span>
              <input type="date" value={follow} onChange={(e) => { setFollow(e.target.value); patch({ follow_up_at: e.target.value || null }); }} />
            </label>
          </div>
          <textarea
            className="d-lead-note"
            rows={2}
            maxLength={1000}
            placeholder="Private note (only you see this)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note !== (lead.owner_note || '') && patch({ owner_note: note.trim() || null })}
          />
        </div>
      )}
    </article>
  );
}

export default function LeadsView({ user, onChat, go }) {
  const [photos, setPhotos] = useState({});
  const [biz, setBiz] = useState([]);
  const [leads, setLeads] = useState([]);
  const [bizId, setBizId] = useState('all');
  const [stage, setStage] = useState('all');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const b = await supabase.from('businesses').select('id,name,owner_id').eq('owner_id', user.id).order('created_at');
    if (b.error) { setLoading(false); return setErr(leadError(b.error)); }
    setBiz(b.data || []);
    if (!b.data || !b.data.length) { setLoading(false); return setLeads([]); }
    const { data, error } = await supabase
      .from('enquiries')
      .select('*, service:services(title)')
      .in('business_id', b.data.map((x) => x.id))
      .order('created_at', { ascending: false })
      .limit(200);
    setLoading(false);
    if (error) return setErr(leadError(error));
    setErr('');
    setLeads(data || []);
    const ids = [...new Set((data || []).map((x) => x.sender_id).filter(Boolean))];
    if (ids.length) {
      const pr = await supabase.from('profiles').select('id,avatar_url').in('id', ids);
      setPhotos(Object.fromEntries((pr.data || []).map((x) => [x.id, x.avatar_url])));
    }
  }, [user.id]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('leads-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'enquiries' }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  const scoped = leads.filter((l) => bizId === 'all' || l.business_id === bizId);
  const count = (id) => scoped.filter((l) => norm(l.status) === id).length;
  const shown = scoped.filter((l) => stage === 'all' || norm(l.status) === stage);
  const due = scoped.filter((l) => l.follow_up_at && l.follow_up_at <= today() && !['converted', 'lost', 'closed'].includes(l.status)).length;
  const bizById = Object.fromEntries(biz.map((b) => [b.id, b]));

  return (
    <div className="dk ld">
      <section className="dk-hero">
        <div>
          <h1>Leads <TrendingUp size={26} /></h1>
          <p>Find, manage and grow your business leads</p>
        </div>
        <svg viewBox="0 0 150 110" className="dk-art" aria-hidden="true">
          <circle cx="40" cy="42" r="14" fill="#8b5cf6" /><path d="M16 96c0-26 48-26 48 0z" fill="#8b5cf6" />
          <circle cx="72" cy="30" r="17" fill="#a78bfa" /><path d="M42 98c0-32 60-32 60 0z" fill="#a78bfa" />
          <circle cx="112" cy="62" r="34" fill="#4c1d95" /><circle cx="112" cy="62" r="25" fill="#fff" /><circle cx="112" cy="62" r="17" fill="#7c3aed" /><circle cx="112" cy="62" r="8" fill="#fff" /><circle cx="112" cy="62" r="3.5" fill="#6d28d9" />
          <path d="M112 62l26-26" stroke="#c4b5fd" strokeWidth="3" /><path d="M134 26l10 2-8 8z" fill="#c4b5fd" />
        </svg>
      </section>
      {err && <p className="msg error">{err}</p>}

      {biz.length > 1 && (
        <select className="d-select wide" value={bizId} onChange={(e) => setBizId(e.target.value)} aria-label="Business">
          <option value="all">All businesses</option>
          {biz.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      )}

      {!loading && biz.length > 0 && (
        <>
          <div className="ld-stats">
            <div><span><Users size={20} /></span><b>{scoped.length}</b><small>Total Leads</small></div>
            <div><span><Star size={20} fill="currentColor" /></span><b>{count('qualified')}</b><small>Qualified</small></div>
            <div><span><CheckCircle2 size={20} /></span><b>{count('converted')}</b><small>Converted</small></div>
            <div><span><Plus size={20} /></span><b>{count('new')}</b><small>New</small></div>
          </div>
          <div className="ld-chips">
            <button className={stage === 'all' ? 'on' : ''} onClick={() => setStage('all')}>All <em>{scoped.length}</em></button>
            {STAGES.map(([id, label]) => (
              <button key={id} className={stage === id ? 'on' : ''} onClick={() => setStage(stage === id ? 'all' : id)}>{label} <em>{count(id)}</em></button>
            ))}
          </div>
          {due > 0 && <p className="ld-due"><CalendarDays size={15} /> {due} follow-up{due > 1 ? 's' : ''} due today or overdue.</p>}
        </>
      )}

      <div className="ld-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && biz.length === 0 && <div className="d-empty"><Target size={22} /><p>Create a business first. Customer enquiries will show up here as leads.</p></div>}
        {!loading && !err && biz.length > 0 && shown.length === 0 && <div className="d-empty"><Inbox size={22} /><p>No leads here yet.</p></div>}
        {shown.map((l) => (
          <LeadCard key={l.id} lead={l} business={bizById[l.business_id]} photo={photos[l.sender_id]} onSaved={load} onChat={onChat} onError={setErr} />
        ))}
      </div>

      {!loading && biz.length > 0 && go && (
        <button className="ld-add" onClick={() => go('mybusiness')}><Plus size={20} /> Get more leads: manage your business <ArrowRight size={18} /></button>
      )}
    </div>
  );
}
