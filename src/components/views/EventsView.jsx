import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Search, ArrowLeft, MapPin, Video, Plus, X, Users, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadImage } from '../../lib/upload';
import { safeUrl, setupError, money, toLocalInput, whenText } from '../../lib/util';
import ImagePick from '../ImagePick.jsx';

const fail = (e) => setupError(e, 'Events', 'phase10_jobs_events.sql');
const endOf = (e) => new Date(e.ends_at || new Date(new Date(e.starts_at).getTime() + 3 * 3600000)).getTime();
const isOver = (e) => endOf(e) < Date.now();
const priceText = (e) => (Number(e.price) > 0 ? `${money(e.price)} · pay the host` : 'Free');

function EventCard({ e, onOpen }) {
  const d = new Date(e.starts_at);
  return (
    <div className="d-card click" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(ev) => ev.key === 'Enter' && onOpen()}>
      <span className="d-datebadge">
        <b>{d.getDate()}</b>
        <small>{d.toLocaleDateString('en-IN', { month: 'short' })}</small>
      </span>
      <div className="d-card-main">
        <b>{e.title} {e.status === 'cancelled' && <span className="d-status a-rejected">Cancelled</span>}</b>
        <small className="d-line">{whenText(e.starts_at)}</small>
        <small className="d-line">
          {e.kind === 'online' ? <><Video size={12} /> Online</> : <><MapPin size={12} /> {e.location || 'In person'}</>}
          {' · '}{e.going_count}{e.capacity ? `/${e.capacity}` : ''} going · {priceText(e)}
        </small>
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
  });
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
    <form className="d-pform" onSubmit={submit}>
      <div className="d-form-head">
        <h3>{initial ? 'Edit event' : 'Create event'}</h3>
        <button type="button" className="d-icon" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      <ImagePick label="Cover image" wide current={initial?.cover_url} file={cover} onPick={setCover} />
      <label className="d-field"><span>Event name *</span>
        <input required minLength={3} maxLength={120} value={f.title} onChange={set('title')} placeholder="e.g. Founders meetup" /></label>
      <label className="d-field"><span>Description</span>
        <textarea rows={4} maxLength={3000} value={f.description} onChange={set('description')} /></label>
      <div className="d-two">
        <label className="d-field"><span>Type</span>
          <select value={f.kind} onChange={set('kind')}><option value="offline">In person</option><option value="online">Online</option></select></label>
        <label className="d-field"><span>Hosted by</span>
          <select value={f.business_id} onChange={set('business_id')}>
            <option value="">Myself</option>
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select></label>
      </div>
      {f.kind === 'offline' ? (
        <label className="d-field"><span>Venue / address</span>
          <input value={f.location} onChange={set('location')} maxLength={200} placeholder="e.g. T-Hub, Hyderabad" /></label>
      ) : (
        <label className="d-field"><span>Meeting link</span>
          <input value={f.join_link} onChange={set('join_link')} maxLength={300} placeholder="Zoom / Google Meet link" /></label>
      )}
      <div className="d-two">
        <label className="d-field"><span>Starts *</span>
          <input required type="datetime-local" value={f.starts_at} onChange={set('starts_at')} /></label>
        <label className="d-field"><span>Ends</span>
          <input type="datetime-local" value={f.ends_at} onChange={set('ends_at')} /></label>
      </div>
      <div className="d-two">
        <label className="d-field"><span>Capacity (empty = unlimited)</span>
          <input type="number" min="1" value={f.capacity} onChange={set('capacity')} /></label>
        <label className="d-field"><span>Ticket price (₹, 0 = free)</span>
          <input type="number" min="0" step="1" value={f.price} onChange={set('price')} /></label>
      </div>
      <p className="d-note">Paid tickets are collected by you directly. Online ticket payment is coming soon.</p>
      {err && <p className="msg error">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create event'}</button>
    </form>
  );
}

/* ---------- Event page ---------- */
function EventPage({ id, user, name, businesses, onBack, onToast, onEdit }) {
  const [ev, setEv] = useState(null);
  const [host, setHost] = useState(null);
  const [reg, setReg] = useState(null);
  const [people, setPeople] = useState([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('events').select('*').eq('id', id).maybeSingle();
    if (error) return setErr(fail(error));
    if (!data) return setErr('This event no longer exists.');
    setEv(data);
    const [h, r] = await Promise.all([
      supabase.from('profiles').select('id,full_name').eq('id', data.host_id).maybeSingle(),
      supabase.from('event_attendees').select('*').eq('event_id', id).eq('user_id', user.id).maybeSingle(),
    ]);
    setHost(h.data);
    setReg(r.data || null);
    if (data.host_id === user.id) {
      const a = await supabase.from('event_attendees').select('*').eq('event_id', id).order('created_at');
      setPeople(a.data || []);
    }
  }, [id, user.id]);

  useEffect(() => { load(); }, [load]);

  if (err) return <div><button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Events</button><p className="msg error">{err}</p></div>;
  if (!ev) return <p className="d-sub">Loading…</p>;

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

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Events</button>
      {ev.cover_url && <img className="d-prod-main" src={ev.cover_url} alt="" />}
      <h2 className="d-title">{ev.title}</h2>
      {ev.status === 'cancelled' && <p className="msg error">This event was cancelled.</p>}
      <p className="d-sub"><CalendarDays size={14} /> {whenText(ev.starts_at)}{ev.ends_at && ` → ${whenText(ev.ends_at)}`}</p>
      <p className="d-sub">
        {ev.kind === 'online' ? <><Video size={14} /> Online</> : <><MapPin size={14} /> {ev.location || 'In person'}</>}
        {' · '}{priceText(ev)}
      </p>
      <p className="d-sub"><Users size={14} /> {ev.going_count}{ev.capacity ? ` of ${ev.capacity}` : ''} going{full ? ' · Full' : ''}</p>
      {host && <p className="d-sub">Hosted by <b>{host.full_name || 'a member'}</b></p>}
      {ev.description && <p className="d-prod-desc">{ev.description}</p>}
      {link && (mine || reg) && <a className="btn btn-outline" href={link} target="_blank" rel="noopener noreferrer"><Video size={17} /> Join link</a>}
      {link && !mine && !reg && <p className="d-note">Register to see the join link.</p>}

      {!mine && (
        reg ? (
          <div className="d-buy">
            <p className="msg info"><Check size={14} /> You're registered{reg.checked_in ? ' · checked in' : ''}.</p>
            {!over && <button className="btn btn-outline" onClick={unregister}>Cancel registration</button>}
          </div>
        ) : (
          <button className="btn btn-primary" disabled={busy || over || full || ev.status !== 'active'} onClick={register}>
            {over ? 'Event ended' : ev.status !== 'active' ? 'Cancelled' : full ? 'Event full' : Number(ev.price) > 0 ? `Register · ${money(ev.price)} (pay host)` : 'Register'}
          </button>
        )
      )}

      {mine && (
        <>
          <div className="d-buy">
            <button className="btn btn-outline" onClick={() => onEdit(ev)}>Edit event</button>
            <button className="btn btn-outline" onClick={toggleCancel}>{ev.status === 'active' ? 'Cancel event' : 'Reactivate event'}</button>
            <button className="btn btn-outline" onClick={remove}>Delete</button>
          </div>
          <h3 className="d-h">Attendees ({people.length})</h3>
          <AttendeeList people={people} onCheck={checkIn} />
        </>
      )}
    </div>
  );
}

function AttendeeList({ people, onCheck }) {
  if (!people.length) return <p className="d-sub">No registrations yet.</p>;
  return (
    <div className="d-list tight">
      {people.map((a) => (
        <div className="d-card" key={a.id}>
          <div className="d-card-main"><b>{a.attendee_name || 'Member'}</b><small>{new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></div>
          <div className="d-card-actions">
            <button className={`d-chip ${a.checked_in ? 'on' : ''}`} onClick={() => onCheck(a)}>{a.checked_in ? 'Checked in' : 'Check in'}</button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
export default function EventsView({ user, name, intent, onToast }) {
  const [tab, setTab] = useState((intent && intent.tab) || 'upcoming');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(intent && intent.create ? 'new' : null);
  const [biz, setBiz] = useState([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    supabase.from('businesses').select('id,name').eq('owner_id', user.id).then(({ data }) => setBiz(data || []), () => {});
  }, [user.id]);

  useEffect(() => {
    if (form || openId) return undefined;
    setLoading(true);
    const t = setTimeout(async () => {
      const since = new Date(Date.now() - 3 * 3600000).toISOString();
      let res;
      if (tab === 'going') {
        res = await supabase.from('event_attendees').select('event:events(*)').eq('user_id', user.id);
        if (!res.error) res = { data: (res.data || []).map((r) => r.event).filter((e) => e && !isOver(e)).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)) };
      } else if (tab === 'hosting') {
        res = await supabase.from('events').select('*').eq('host_id', user.id).order('starts_at', { ascending: false });
      } else {
        let query = supabase.from('events').select('*').eq('status', 'active').gte('starts_at', since).order('starts_at').limit(60);
        const term = q.trim().replace(/[%,()]/g, ' ');
        if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,location.ilike.%${term}%`);
        if (kind) query = query.eq('kind', kind);
        res = await query;
      }
      setLoading(false);
      if (res.error) setErr(fail(res.error));
      else { setErr(''); setRows(res.data || []); }
    }, 250);
    return () => clearTimeout(t);
  }, [tab, q, kind, user.id, form, openId, tick]);

  if (form)
    return (
      <EventForm
        userId={user.id}
        businesses={biz}
        initial={form === 'new' ? null : form}
        onCancel={() => setForm(null)}
        onDone={() => { const wasEdit = form !== 'new'; setForm(null); if (!wasEdit) setTab('hosting'); setTick((n) => n + 1); }}
      />
    );

  if (openId)
    return <EventPage id={openId} user={user} name={name} businesses={biz} onBack={() => setOpenId(null)} onToast={onToast} onEdit={(ev) => { setOpenId(null); setForm(ev); }} />;

  return (
    <div>
      <div className="d-form-head">
        <h2 className="d-title">Events</h2>
        <button className="btn btn-primary d-small solid" onClick={() => setForm('new')}><Plus size={16} /> Create</button>
      </div>
      <p className="d-sub">Meetups, webinars and workshops.</p>

      <div className="d-tabsbar" role="tablist">
        {[['upcoming', 'Upcoming'], ['going', "I'm going"], ['hosting', 'Hosting']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'upcoming' && (
        <>
          <label className="d-search">
            <Search size={18} />
            <input placeholder="Search events…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="d-chips">
            {[['', 'All'], ['online', 'Online'], ['offline', 'In person']].map(([k, label]) => (
              <button key={k} className={`d-chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{label}</button>
            ))}
          </div>
        </>
      )}

      {err && <p className="msg error d-gap">{err}</p>}
      {loading && <p className="d-sub d-gap">Loading…</p>}
      {!loading && !err && rows.length === 0 && (
        <div className="d-empty"><CalendarDays size={22} /><p>{tab === 'going' ? 'You have not registered for any upcoming events.' : tab === 'hosting' ? 'You are not hosting any events yet.' : 'No upcoming events. Create the first one.'}</p></div>
      )}
      <div className="d-list">
        {rows.map((e) => <EventCard key={e.id} e={e} onOpen={() => setOpenId(e.id)} />)}
      </div>
    </div>
  );
}
