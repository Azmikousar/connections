import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CalendarCheck, Clock, Search, ArrowLeft, ArrowRight, MapPin, Video, Plus, X, Users, Check, Share2, Info, List, Star, Gift, Camera, Trophy, Mic, TrendingUp, CheckCircle2, Pencil } from 'lucide-react';
import Avatar from '../Avatar.jsx';
import { supabase } from '../../lib/supabase';
import { uploadImage } from '../../lib/upload';
import { safeUrl, setupError, money, toLocalInput, whenText } from '../../lib/util';
import ImagePick from '../ImagePick.jsx';

const fail = (e) => setupError(e, 'Events', 'phase10_jobs_events.sql');
const endOf = (e) => new Date(e.ends_at || new Date(new Date(e.starts_at).getTime() + 3 * 3600000)).getTime();
const isOver = (e) => endOf(e) < Date.now();
const arr = (v) => (Array.isArray(v) ? v : []);
const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmtT = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const timeRange = (e) => (e.ends_at ? `${fmtT(e.starts_at)} – ${fmtT(e.ends_at)}` : fmtT(e.starts_at));
const AG_ICONS = [Users, Mic, TrendingUp, Clock];
const ACT_ICONS = [Gift, Camera, Trophy, Star];
const priceText = (e) => (Number(e.price) > 0 ? `${money(e.price)} · pay the host` : 'Free');

function EventCard({ e, onOpen }) {
  const d = new Date(e.starts_at);
  return (
    <div className="ev-row" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(ev) => ev.key === 'Enter' && onOpen()}>
      <span className="ev-badge"><b>{d.getDate()}</b><small>{d.toLocaleDateString('en-IN', { month: 'short' })}</small></span>
      <div className="ev-row-main">
        <b>{e.title} {e.status === 'cancelled' && <em className="ev-cx">Cancelled</em>}</b>
        <small>{fmtDay(e.starts_at)} · {timeRange(e)}</small>
        <small>{e.kind === 'online' ? <><Video size={12} /> Online</> : <><MapPin size={12} /> {e.location || 'In person'}</>} · {e.going_count}{e.capacity ? `/${e.capacity}` : ''} going · {priceText(e)}</small>
      </div>
      <ArrowRight size={16} />
    </div>
  );
}

function Agenda({ items, limit }) {
  const list = limit ? items.slice(0, limit) : items;
  return (
    <ol className="ev-agenda">
      {list.map((a, i) => {
        const Ic = AG_ICONS[i % AG_ICONS.length];
        return (
          <li key={i}>
            <i className="ev-dot" />
            <span className="ev-aico"><Ic size={18} /></span>
            <div>
              <small>{a.time}</small>
              <b>{a.title}</b>
              {arr(a.bullets).map((t, j) => <p key={j}>{t}</p>)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Activities({ items }) {
  return (
    <div className="ev-acts">
      {items.map((t, i) => {
        const Ic = ACT_ICONS[i % ACT_ICONS.length];
        return <div key={i}><Ic size={22} /><b>{t}</b></div>;
      })}
    </div>
  );
}

function ListEditor({ label, items, setItems, placeholder }) {
  const [draft, setDraft] = useState('');
  const add = () => { const v = draft.trim(); if (v) { setItems([...items, v]); setDraft(''); } };
  return (
    <div className="ev-field"><span>{label}</span>
      <div className="ev-addrow">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} placeholder={placeholder} />
        <button type="button" onClick={add}>Add</button>
      </div>
      {items.map((it, i) => (
        <div className="ev-chip" key={i}>{it}<button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Remove"><X size={14} /></button></div>
      ))}
    </div>
  );
}

function AgendaEditor({ agenda, setAgenda }) {
  const [d, setD] = useState({ time: '', title: '', bullets: '' });
  const add = () => {
    if (!d.time.trim() || !d.title.trim()) return;
    setAgenda([...agenda, { time: d.time.trim(), title: d.title.trim(), bullets: d.bullets.split('\n').map((x) => x.trim()).filter(Boolean) }]);
    setD({ time: '', title: '', bullets: '' });
  };
  return (
    <div className="ev-field"><span>Agenda</span>
      {agenda.map((a, i) => (
        <div className="ev-chip col" key={i}><div><small>{a.time}</small><b>{a.title}</b></div>
          <button type="button" onClick={() => setAgenda(agenda.filter((_, j) => j !== i))} aria-label="Remove"><X size={14} /></button></div>
      ))}
      <div className="ev-agadd">
        <input value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} placeholder="10:00 AM – 10:30 AM" />
        <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="Session title" />
        <textarea rows={2} value={d.bullets} onChange={(e) => setD({ ...d, bullets: e.target.value })} placeholder="One detail per line (optional)" />
        <button type="button" onClick={add}><Plus size={14} /> Add agenda item</button>
      </div>
    </div>
  );
}

/* ---------- Create / edit ---------- */
function EventForm({ userId, businesses, initial, onDone, onCancel }) {
  const [f, setF] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    kind: initial?.kind || 'offline',
    location: initial?.location || '',
    join_link: initial?.join_link || '',
    starts_at: toLocalInput(initial?.starts_at),
    ends_at: toLocalInput(initial?.ends_at),
    capacity: initial?.capacity ? String(initial.capacity) : '',
    price: initial ? String(initial.price) : '0',
    business_id: initial?.business_id || '',
    tagline: initial?.tagline || '',
    organizer_name: initial?.organizer_name || '',
    organizer_link: initial?.organizer_link || '',
  });
  const [objectives, setObjectives] = useState(arr(initial?.objectives));
  const [activities, setActivities] = useState(arr(initial?.activities));
  const [benefits, setBenefits] = useState(arr(initial?.benefits));
  const [bring, setBring] = useState(arr(initial?.what_to_bring));
  const [agenda, setAgenda] = useState(arr(initial?.agenda));
  const [cover, setCover] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (f.ends_at && new Date(f.ends_at) <= new Date(f.starts_at)) return setErr('The end time must be after the start time.');
    if (f.join_link.trim() && !safeUrl(f.join_link.trim())) return setErr('Enter a valid meeting link.');
    setBusy(true);
    setErr('');
    try {
      const row = {
        title: f.title.trim(),
        description: f.description.trim() || null,
        kind: f.kind,
        location: f.location.trim() || null,
        join_link: f.join_link.trim() || null,
        starts_at: new Date(f.starts_at).toISOString(),
        ends_at: f.ends_at ? new Date(f.ends_at).toISOString() : null,
        capacity: f.capacity === '' ? null : Math.max(1, Math.floor(Number(f.capacity))),
        price: Number(f.price) || 0,
        business_id: f.business_id || null,
      };
      const extra = {
        tagline: f.tagline.trim() || null,
        organizer_name: f.organizer_name.trim() || null,
        organizer_link: f.organizer_link.trim() && safeUrl(f.organizer_link.trim()) ? f.organizer_link.trim() : null,
        objectives, activities, benefits, what_to_bring: bring, agenda,
      };
      const hasExtra = Object.values(extra).some((v) => (Array.isArray(v) ? v.length : v)) || (initial && ('tagline' in initial));
      if (hasExtra) Object.assign(row, extra);
      if (cover) row.cover_url = await uploadImage(userId, 'event', cover, 1280);
      const { error } = initial ? await supabase.from('events').update(row).eq('id', initial.id) : await supabase.from('events').insert({ ...row, host_id: userId });
      if (error) throw error;
      onDone();
    } catch (ex) {
      setErr(fail(ex));
      setBusy(false);
    }
  };

  return (
    <form className="ev-form" onSubmit={submit}>
      <div className="ev-fhead">
        <h3>{initial ? 'Edit Event' : 'Create Event'}</h3>
        <button type="button" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      <ImagePick label="Cover / banner image" wide current={initial?.cover_url} file={cover} onPick={setCover} />
      <label className="ev-field"><span>Event name *</span>
        <input required minLength={3} maxLength={120} value={f.title} onChange={set('title')} placeholder="e.g. Bangalore Business Networking Meet 2026" /></label>
      <label className="ev-field"><span>Tagline</span>
        <input maxLength={120} value={f.tagline} onChange={set('tagline')} placeholder="Connect • Collaborate • Grow" /></label>
      <label className="ev-field"><span>Description</span>
        <textarea rows={4} maxLength={3000} value={f.description} onChange={set('description')} /></label>
      <div className="ev-two">
        <label className="ev-field"><span>Type</span>
          <select value={f.kind} onChange={set('kind')}><option value="offline">In person</option><option value="online">Online</option></select></label>
        <label className="ev-field"><span>Hosted by</span>
          <select value={f.business_id} onChange={set('business_id')}>
            <option value="">Myself</option>
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select></label>
      </div>
      {f.kind === 'offline' ? (
        <label className="ev-field"><span>Venue / address</span>
          <input value={f.location} onChange={set('location')} maxLength={200} placeholder="e.g. The Business Convention Hall, Bangalore" /></label>
      ) : (
        <label className="ev-field"><span>Meeting link</span>
          <input value={f.join_link} onChange={set('join_link')} maxLength={300} placeholder="Zoom / Google Meet link" /></label>
      )}
      <div className="ev-two">
        <label className="ev-field"><span>Starts *</span>
          <input required type="datetime-local" value={f.starts_at} onChange={set('starts_at')} /></label>
        <label className="ev-field"><span>Ends</span>
          <input type="datetime-local" value={f.ends_at} onChange={set('ends_at')} /></label>
      </div>
      <div className="ev-two">
        <label className="ev-field"><span>Capacity (empty = unlimited)</span>
          <input type="number" min="1" value={f.capacity} onChange={set('capacity')} /></label>
        <label className="ev-field"><span>Ticket price (₹, 0 = free)</span>
          <input type="number" min="0" step="1" value={f.price} onChange={set('price')} /></label>
      </div>
      <ListEditor label="Objectives" items={objectives} setItems={setObjectives} placeholder="Build meaningful business connections" />
      <AgendaEditor agenda={agenda} setAgenda={setAgenda} />
      <ListEditor label="Activities" items={activities} setItems={setActivities} placeholder="Business Card Exchange" />
      <ListEditor label="Participant benefits" items={benefits} setItems={setBenefits} placeholder="High-quality business networking" />
      <ListEditor label="What to bring" items={bring} setItems={setBring} placeholder="Business cards" />
      <label className="ev-field"><span>Organizer name</span>
        <input value={f.organizer_name} onChange={set('organizer_name')} maxLength={120} placeholder="Defaults to your name" /></label>
      <label className="ev-field"><span>Organizer link</span>
        <input value={f.organizer_link} onChange={set('organizer_link')} maxLength={300} placeholder="https://wa.me/91… or your website" /></label>
      <p className="ev-note">Paid tickets are collected by you directly. Online ticket payment is coming soon.</p>
      {err && <p className="ev-err">{err}</p>}
      <button className="ev-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create event'}</button>
    </form>
  );
}

/* ---------- Event page ---------- */
function EventPage({ id, user, name, businesses, onBack, onToast, onEdit }) {
  const [ev, setEv] = useState(null);
  const [host, setHost] = useState(null);
  const [reg, setReg] = useState(null);
  const [people, setPeople] = useState([]);
  const [pics, setPics] = useState({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('events').select('*').eq('id', id).maybeSingle();
    if (error) return setErr(fail(error));
    if (!data) return setErr('This event no longer exists.');
    setEv(data);
    const [h, r] = await Promise.all([
      supabase.from('profiles').select('id,full_name,avatar_url').eq('id', data.host_id).maybeSingle(),
      supabase.from('event_attendees').select('*').eq('event_id', id).eq('user_id', user.id).maybeSingle(),
    ]);
    setHost(h.data);
    setReg(r.data || null);
    if (data.host_id === user.id) {
      const a = await supabase.from('event_attendees').select('*').eq('event_id', id).order('created_at');
      setPeople(a.data || []);
      const ids = [...new Set((a.data || []).map((x) => x.user_id).filter(Boolean))];
      if (ids.length) {
        const pr = await supabase.from('profiles').select('id,avatar_url').in('id', ids);
        setPics(Object.fromEntries((pr.data || []).map((x) => [x.id, x.avatar_url])));
      }
    }
  }, [id, user.id]);

  useEffect(() => { load(); }, [load]);

  if (err) return <div className="ev ev-page"><button className="ev-back" onClick={onBack}><ArrowLeft size={16} /> Events</button><p className="ev-err">{err}</p></div>;
  if (!ev) return <div className="ev ev-page"><p className="ev-note">Loading…</p></div>;

  const mine = ev.host_id === user.id;
  const over = isOver(ev);
  const full = ev.capacity && ev.going_count >= ev.capacity;
  const link = ev.join_link ? safeUrl(ev.join_link) : null;

  const register = async () => {
    setBusy(true);
    const { error } = await supabase.from('event_attendees').insert({ event_id: id, user_id: user.id, attendee_name: name });
    setBusy(false);
    if (error) return onToast(fail(error));
    onToast("You're registered");
    load();
  };
  const unregister = async () => {
    if (!window.confirm('Cancel your registration?')) return;
    await supabase.from('event_attendees').delete().eq('id', reg.id);
    load();
  };
  const toggleCancel = async () => {
    const next = ev.status === 'active' ? 'cancelled' : 'active';
    if (next === 'cancelled' && !window.confirm('Cancel this event? Registered people will see it as cancelled.')) return;
    await supabase.from('events').update({ status: next }).eq('id', id);
    load();
  };
  const remove = async () => {
    if (!window.confirm('Delete this event permanently?')) return;
    await supabase.from('events').delete().eq('id', id);
    onBack();
  };
  const checkIn = async (a) => {
    await supabase.from('event_attendees').update({ checked_in: !a.checked_in }).eq('id', a.id);
    load();
  };

  const shareEv = async () => {
    const text = `${ev.title} · ${fmtDay(ev.starts_at)}`;
    try {
      if (navigator.share) await navigator.share({ title: ev.title, text, url: window.location.origin });
      else { await navigator.clipboard.writeText(`${text} ${window.location.origin}`); onToast('Link copied'); }
    } catch { /* cancelled */ }
  };
  const agenda = arr(ev.agenda);

  return (
    <div className="ev ev-page">
      <button className="ev-back" onClick={onBack}><ArrowLeft size={16} /> Events</button>
      <section className="ev-hero" style={ev.cover_url ? { backgroundImage: `url(${ev.cover_url})` } : undefined}>
        <div className="ev-hero-in">
          <span className="ev-pill"><i /> {ev.status === 'cancelled' ? 'Cancelled' : over ? 'Ended' : 'Upcoming'}</span>
          <button className="ev-share" onClick={shareEv} aria-label="Share"><Share2 size={16} /></button>
          <h1>{ev.title}</h1>
          {ev.tagline && <p>{ev.tagline}</p>}
        </div>
      </section>

      <section className="ev-meta">
        <div><span><CalendarCheck size={22} /></span><p><b>{fmtDay(ev.starts_at)}</b><small>{timeRange(ev)}</small></p></div>
        <div><span>{ev.kind === 'online' ? <Video size={22} /> : <MapPin size={22} />}</span><p><b>{ev.kind === 'online' ? 'Online event' : ev.location || 'In person'}</b><small>{priceText(ev)} · {ev.going_count}{ev.capacity ? ` of ${ev.capacity}` : ''} going{full ? ' · Full' : ''}</small></p></div>
      </section>

      {ev.status === 'cancelled' && <p className="ev-err">This event was cancelled.</p>}

      {!mine && (
        reg ? (
          <div className="ev-reg">
            <p><CheckCircle2 size={16} /> You're registered{reg.checked_in ? ' · checked in' : ''}</p>
            {link && <a className="ev-ghost" href={link} target="_blank" rel="noopener noreferrer"><Video size={16} /> Join link</a>}
            {!over && <button className="ev-ghost" onClick={unregister}>Cancel registration</button>}
          </div>
        ) : (
          <>
            <button className="ev-primary" disabled={busy || over || full || ev.status !== 'active'} onClick={register}>
              <CalendarCheck size={17} /> {over ? 'Event ended' : ev.status !== 'active' ? 'Cancelled' : full ? 'Event full' : Number(ev.price) > 0 ? `Register Now · ${money(ev.price)} (pay host)` : 'Register Now'}
            </button>
            {link && <p className="ev-note">Register to see the join link.</p>}
          </>
        )
      )}

      {ev.description && <section className="ev-card"><h3><Info size={18} /> About this event</h3><p className="ev-text">{ev.description}</p></section>}
      {arr(ev.objectives).length > 0 && (
        <section className="ev-card"><h3><Star size={18} /> Objectives</h3><ul className="ev-ticks">{arr(ev.objectives).map((t, i) => <li key={i}><Check size={15} /> {t}</li>)}</ul></section>
      )}
      {agenda.length > 0 && <section className="ev-card"><h3><List size={18} /> Event Agenda</h3><Agenda items={agenda} /></section>}
      {arr(ev.activities).length > 0 && <section className="ev-card"><h3><Star size={18} /> Event Activities</h3><Activities items={arr(ev.activities)} /></section>}
      {arr(ev.benefits).length > 0 && (
        <section className="ev-card"><h3><Gift size={18} /> Participant Benefits</h3><ul className="ev-ticks">{arr(ev.benefits).map((t, i) => <li key={i}><Check size={15} /> {t}</li>)}</ul></section>
      )}
      {arr(ev.what_to_bring).length > 0 && (
        <section className="ev-card"><h3><Users size={18} /> What to bring</h3><ul className="ev-ticks">{arr(ev.what_to_bring).map((t, i) => <li key={i}><Check size={15} /> {t}</li>)}</ul></section>
      )}

      <section className="ev-card ev-org">
        <Avatar url={host?.avatar_url || null} name={ev.organizer_name || host?.full_name || 'Host'} />
        <div><small>Organized by</small><b>{ev.organizer_name || host?.full_name || 'a member'}</b></div>
        {ev.organizer_link && safeUrl(ev.organizer_link) && <a className="ev-ghost" href={safeUrl(ev.organizer_link)} target="_blank" rel="noopener noreferrer">Contact</a>}
      </section>

      {mine && (
        <>
          <div className="ev-owner">
            <button onClick={() => onEdit(ev)}><Pencil size={15} /> Edit event</button>
            <button onClick={toggleCancel}>{ev.status === 'active' ? 'Cancel event' : 'Reactivate event'}</button>
            <button className="del" onClick={remove}>Delete</button>
          </div>
          <section className="ev-card"><h3><Users size={18} /> Attendees ({people.length})</h3><AttendeeList people={people} pics={pics} onCheck={checkIn} /></section>
        </>
      )}
    </div>
  );
}

function AttendeeList({ people, pics, onCheck }) {
  if (!people.length) return <p className="ev-note">No registrations yet.</p>;
  return (
    <div className="ev-people">
      {people.map((a) => (
        <div key={a.id}>
          <Avatar url={pics[a.user_id] || null} name={a.attendee_name || 'Member'} />
          <span><b>{a.attendee_name || 'Member'}</b><small>{new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></span>
          <button className={a.checked_in ? 'on' : ''} onClick={() => onCheck(a)}>{a.checked_in ? 'Checked in' : 'Check in'}</button>
        </div>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
export default function EventsView({ user, name, intent, onToast }) {
  const [tab, setTab] = useState(intent && intent.tab === 'hosting' ? 'mine' : intent && intent.tab === 'going' ? 'mine' : 'upcoming');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [regIds, setRegIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(intent && intent.create ? 'new' : null);
  const [biz, setBiz] = useState([]);
  const [tick, setTick] = useState(0);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    supabase.from('businesses').select('id,name').eq('owner_id', user.id).then(({ data }) => setBiz(data || []), () => {});
  }, [user.id]);

  useEffect(() => {
    if (form || openId) return undefined;
    setLoading(true);
    const t = setTimeout(async () => {
      const since = new Date(Date.now() - 3 * 3600000).toISOString();
      const reg = await supabase.from('event_attendees').select('event_id').eq('user_id', user.id);
      if (!reg.error) setRegIds(new Set((reg.data || []).map((r) => r.event_id)));
      let res;
      const term = q.trim().replace(/[%,()]/g, ' ');
      if (tab === 'mine') {
        const [a, h] = await Promise.all([
          supabase.from('event_attendees').select('event:events(*)').eq('user_id', user.id),
          supabase.from('events').select('*').eq('host_id', user.id),
        ]);
        res = a.error ? a : h.error ? h : { data: [...new Map([...(a.data || []).map((r) => r.event).filter(Boolean), ...(h.data || [])].map((e) => [e.id, e])).values()].sort((x, y) => new Date(y.starts_at) - new Date(x.starts_at)) };
      } else if (tab === 'past') {
        let query = supabase.from('events').select('*').lt('starts_at', since).order('starts_at', { ascending: false }).limit(60);
        if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,location.ilike.%${term}%`);
        res = await query;
      } else {
        let query = supabase.from('events').select('*').eq('status', 'active').gte('starts_at', since).order('starts_at').limit(60);
        if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,location.ilike.%${term}%`);
        res = await query;
      }
      setLoading(false);
      if (res.error) setErr(fail(res.error));
      else { setErr(''); setRows(res.data || []); }
    }, 250);
    return () => clearTimeout(t);
  }, [tab, q, user.id, form, openId, tick]);

  const quickRegister = async (e) => {
    setBusyId(e.id);
    const { error } = await supabase.from('event_attendees').insert({ event_id: e.id, user_id: user.id, attendee_name: name });
    setBusyId(null);
    if (error) return onToast(fail(error));
    onToast("You're registered");
    setTick((n) => n + 1);
  };

  const shareEv = async (e) => {
    const text = `${e.title} · ${fmtDay(e.starts_at)}`;
    try {
      if (navigator.share) await navigator.share({ title: e.title, text, url: window.location.origin });
      else { await navigator.clipboard.writeText(`${text} ${window.location.origin}`); onToast('Link copied'); }
    } catch { /* cancelled */ }
  };

  if (form)
    return (
      <div className="ev">
        <EventForm
          userId={user.id}
          businesses={biz}
          initial={form === 'new' ? null : form}
          onCancel={() => setForm(null)}
          onDone={() => { const wasEdit = form !== 'new'; setForm(null); if (!wasEdit) setTab('mine'); setTick((n) => n + 1); }}
        />
      </div>
    );

  if (openId)
    return <EventPage id={openId} user={user} name={name} businesses={biz} onBack={() => setOpenId(null)} onToast={onToast} onEdit={(ev) => { setOpenId(null); setForm(ev); }} />;

  const feat = tab === 'upcoming' && !q.trim() ? rows[0] : null;
  const rest = feat ? rows.slice(1) : rows;
  const agenda = feat ? arr(feat.agenda) : [];
  const acts = feat ? arr(feat.activities) : [];
  const fOver = feat ? isOver(feat) : false;
  const fFull = feat && feat.capacity && feat.going_count >= feat.capacity;
  const fReg = feat ? regIds.has(feat.id) : false;
  const fMine = feat ? feat.host_id === user.id : false;

  return (
    <div className="ev">
      <section className="ev-top">
        <div>
          <h1>Events</h1>
          <p>Meetups, webinars and networking events</p>
        </div>
        <button className="ev-create" onClick={() => setForm('new')}><Plus size={17} /> Create Event</button>
      </section>

      <div className="ev-tabs" role="tablist">
        {[['upcoming', 'Upcoming', CalendarCheck], ['past', 'Past Events', Clock], ['mine', 'My Events', Star]].map(([id, label, Ic]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}><Ic size={16} /> {label}</button>
        ))}
      </div>

      <label className="ev-search"><Search size={18} /><input placeholder="Search events…" value={q} onChange={(e) => setQ(e.target.value)} /></label>

      {err && <p className="ev-err">{err}</p>}
      {loading && <p className="ev-note">Loading…</p>}
      {!loading && !err && rows.length === 0 && (
        <div className="ev-empty"><CalendarDays size={24} /><p>{tab === 'mine' ? 'Events you host or register for show up here.' : tab === 'past' ? 'No past events yet.' : 'No upcoming events. Create the first one.'}</p></div>
      )}

      {feat && (
        <section className="ev-feat">
          <div className="ev-hero" style={feat.cover_url ? { backgroundImage: `url(${feat.cover_url})` } : undefined} onClick={() => setOpenId(feat.id)}>
            <div className="ev-hero-in">
              <span className="ev-pill"><i /> Upcoming</span>
              <button className="ev-share" onClick={(e) => { e.stopPropagation(); shareEv(feat); }} aria-label="Share"><Share2 size={16} /></button>
              <h1>{feat.title}</h1>
              {feat.tagline && <p>{feat.tagline}</p>}
            </div>
          </div>
          <div className="ev-meta">
            <div><span><CalendarCheck size={22} /></span><p><b>{fmtDay(feat.starts_at)}</b><small>{timeRange(feat)}</small></p></div>
            <div><span>{feat.kind === 'online' ? <Video size={22} /> : <MapPin size={22} />}</span><p><b>{feat.kind === 'online' ? 'Online event' : feat.location || 'In person'}</b><small>{priceText(feat)}</small></p></div>
          </div>
          <div className="ev-btns">
            {fMine ? <button className="ev-primary" onClick={() => setOpenId(feat.id)}><Pencil size={16} /> Manage</button>
              : fReg ? <button className="ev-primary done" onClick={() => setOpenId(feat.id)}><CheckCircle2 size={17} /> Registered</button>
                : <button className="ev-primary" disabled={fOver || fFull || busyId === feat.id} onClick={() => quickRegister(feat)}><CalendarCheck size={17} /> {fFull ? 'Event full' : busyId === feat.id ? 'Registering…' : 'Register Now'}</button>}
            <button className="ev-ghost" onClick={() => setOpenId(feat.id)}><Info size={16} /> View Details</button>
          </div>
        </section>
      )}

      {feat && agenda.length > 0 && (
        <section className="ev-card">
          <div className="ev-card-head"><h3><List size={18} /> Event Agenda</h3><button onClick={() => setOpenId(feat.id)}>View Full Agenda <ArrowRight size={14} /></button></div>
          <Agenda items={agenda} limit={3} />
        </section>
      )}
      {feat && acts.length > 0 && <section className="ev-card"><h3><Star size={18} /> Event Activities</h3><Activities items={acts.slice(0, 3)} /></section>}
      {feat && (
        <section className="ev-cta">
          <Users size={34} />
          <div><b>Join. Connect. Collaborate. Grow.</b><small>Be a part of {feat.title}!</small></div>
          <button onClick={() => (fReg || fMine ? setOpenId(feat.id) : quickRegister(feat))}>{fReg ? 'View' : 'Register Now'} <ArrowRight size={14} /></button>
        </section>
      )}

      {rest.length > 0 && <h3 className="ev-sub">{feat ? 'More events' : tab === 'past' ? 'Past events' : 'Events'}</h3>}
      <div className="ev-list">
        {rest.map((e) => <EventCard key={e.id} e={e} onOpen={() => setOpenId(e.id)} />)}
      </div>
    </div>
  );
}
