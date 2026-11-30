import { useCallback, useEffect, useState } from 'react';
import { Target, Inbox } from 'lucide-react';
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

function LeadCard({ lead, business, onSaved, onChat, onError }) {
  const [note, setNote] = useState(lead.owner_note || '');
  const [follow, setFollow] = useState(lead.follow_up_at || '');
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
  const href = !c ? null : c.includes('@') ? `mailto:${c}` : /^[+\d][\d\s()+-]{6,}$/.test(c) ? `tel:${c.replace(/[^+\d]/g, '')}` : null;

  return (
    <div className={`d-card col lead ${overdue ? 'overdue' : ''}`}>
      <div className="d-card-main">
        <b>{lead.sender_name || 'Someone'} <span className={`d-status l-${norm(lead.status)}`}>{norm(lead.status)}</span></b>
        <small>
          {business.name} · {new Date(lead.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          {lead.service?.title && <> · {lead.service.title}</>}
        </small>
        <p>{lead.message}</p>
        {c && (href ? <a className="d-link" href={href}>{c}</a> : <small>{c}</small>)}
      </div>
      <div className="d-lead-edit">
        <select className="d-select" value={norm(lead.status)} onChange={(e) => patch({ status: e.target.value })} aria-label="Stage">
          {STAGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <label className="d-follow">
          <span>{overdue ? 'Follow-up overdue' : 'Follow up on'}</span>
          <input type="date" value={follow} onChange={(e) => { setFollow(e.target.value); patch({ follow_up_at: e.target.value || null }); }} />
        </label>
        <button className="btn btn-outline d-small" onClick={reply}>Reply in chat</button>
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
  );
}

export default function LeadsView({ user, onChat }) {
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
    <div>
      <h2 className="d-title">Leads</h2>
      <p className="d-sub">Every enquiry sent to your businesses, from first contact to sale.</p>
      {err && <p className="msg error">{err}</p>}

      {biz.length > 1 && (
        <select className="d-select wide" value={bizId} onChange={(e) => setBizId(e.target.value)} aria-label="Business">
          <option value="all">All businesses</option>
          {biz.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      )}

      {!loading && biz.length > 0 && (
        <>
          <div className="d-pipeline">
            <button className={`d-stage ${stage === 'all' ? 'on' : ''}`} onClick={() => setStage('all')}><b>{scoped.length}</b><span>All</span></button>
            {STAGES.map(([id, label]) => (
              <button key={id} className={`d-stage ${stage === id ? 'on' : ''}`} onClick={() => setStage(stage === id ? 'all' : id)}><b>{count(id)}</b><span>{label}</span></button>
            ))}
          </div>
          {due > 0 && <p className="msg info">{due} follow-up{due > 1 ? 's' : ''} due today or overdue.</p>}
        </>
      )}

      <div className="d-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && biz.length === 0 && <div className="d-empty"><Target size={22} /><p>Create a business first. Customer enquiries will show up here as leads.</p></div>}
        {!loading && !err && biz.length > 0 && shown.length === 0 && <div className="d-empty"><Inbox size={22} /><p>No leads here yet.</p></div>}
        {shown.map((l) => (
          <LeadCard key={l.id} lead={l} business={bizById[l.business_id]} onSaved={load} onChat={onChat} onError={setErr} />
        ))}
      </div>
    </div>
  );
}
