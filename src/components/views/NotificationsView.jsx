import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, UserPlus, UserCheck, Inbox, Bell, CheckCheck, ShoppingBag, Star, Briefcase, CalendarDays, GraduationCap, Handshake, Gift, Wrench, LayoutGrid, Settings, ChevronRight, Megaphone } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Avatar from '../Avatar.jsx';

const KIND = {
  like: { icon: Heart, text: 'liked your post', to: 'feed' },
  comment: { icon: MessageCircle, text: 'commented on your post', to: 'feed' },
  connection_request: { icon: UserPlus, text: 'sent you a connection request', to: 'network' },
  connection_accepted: { icon: UserCheck, text: 'accepted your connection request', to: 'network' },
  enquiry: { icon: Inbox, text: 'sent an enquiry to your business', to: 'mybusiness' },
  job_application: { icon: Briefcase, text: 'applied to your job', to: 'jobs', opts: { tab: 'manage' } },
  application_update: { icon: Briefcase, text: 'updated your job application', to: 'jobs', opts: { tab: 'applied' } },
  event_register: { icon: CalendarDays, text: 'registered for your event', to: 'events', opts: { tab: 'hosting' } },
  enrollment: { icon: GraduationCap, text: 'enrolled in your course', to: 'learning', opts: { tab: 'teach' } },
  enrollment_update: { icon: GraduationCap, text: 'approved your course enrolment', to: 'learning' },
  partner_request: { icon: Handshake, text: 'sent you a collaboration request', to: 'partnerships', opts: { tab: 'mine' } },
  partner_update: { icon: Handshake, text: 'answered your collaboration request', to: 'partnerships', opts: { tab: 'sent' } },
  cs_update: { icon: Wrench, text: 'Home Services update', to: 'ccservices', opts: { tab: 'bookings' }, system: true },
  hs_new: { icon: Wrench, text: 'booked your home service', to: 'ccservices', opts: { tab: 'bookings' } },
  hs_update: { icon: Wrench, text: 'updated a home service booking', to: 'ccservices', opts: { tab: 'bookings' } },
  referral: { icon: Gift, text: 'joined with your referral code', to: 'referrals' },
  review: { icon: Star, text: 'reviewed your business', to: 'mybusiness' },
  order_new: { icon: ShoppingBag, text: 'placed an order with your business', to: 'mybusiness' },
  order_update: { icon: ShoppingBag, text: 'updated an order', to: 'marketplace', opts: { tab: 'orders' } },
};

export const GROUPS = {
  requests: ['connection_request', 'connection_accepted', 'enquiry', 'job_application', 'application_update', 'enrollment', 'enrollment_update', 'partner_request', 'partner_update'],
  activity: ['like', 'comment', 'review', 'order_new', 'order_update', 'referral', 'hs_new', 'hs_update', 'cs_update'],
  events: ['event_register'],
};
const TABS = [['all', 'All', LayoutGrid], ['requests', 'Requests', MessageCircle], ['activity', 'Activity', Heart], ['events', 'Events', CalendarDays]];

function ago(iso) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function NotificationsView({ user, go, onChanged }) {
  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const peopleRef = useRef({});
  const [tab, setTab] = useState('all');
  const [muted, setMuted] = useState([]);
  useEffect(() => {
    supabase.from('user_prefs').select('muted').eq('user_id', user.id).maybeSingle().then(({ data }) => setMuted(data?.muted || []));
  }, [user.id]);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    setLoading(false);
    if (error) {
      setErr(/does not exist|schema cache|relation/i.test(error.message)
        ? 'Notifications are not set up yet. Run supabase/phase6_notifications.sql in the Supabase SQL Editor.'
        : error.message);
      return;
    }
    setErr('');
    setRows(data || []);
    const need = [...new Set((data || []).map((r) => r.actor_id))].filter((id) => id && !peopleRef.current[id]);
    if (need.length) {
      const p = await supabase.from('profiles').select('id,full_name,avatar_url').in('id', need);
      (p.data || []).forEach((x) => { peopleRef.current[x.id] = x; });
      setPeople({ ...peopleRef.current });
    }
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('notif-list')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load, user.id]);

  const markAll = async () => {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null);
    await load();
    onChanged();
  };

  const open = async (n) => {
    if (!n.read_at) {
      await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id);
      onChanged();
    }
    go(KIND[n.type]?.to || 'home', KIND[n.type]?.opts || null);
  };

  const unread = rows.filter((r) => !r.read_at).length;
  const hidden = muted.flatMap((g) => GROUPS[g] || []);
  const shown = rows.filter((r) => !hidden.includes(r.type) && (tab === 'all' || (GROUPS[tab] || []).includes(r.type)));

  return (
    <div className="nt">
      <section className="nt-hero">
        <svg viewBox="0 0 90 90" className="nt-bell" aria-hidden="true">
          <path d="M45 12c-16 0-26 12-26 28v14l-8 10h68l-8-10V40c0-16-10-28-26-28z" fill="#d9c8fb" />
          <path d="M45 12c-16 0-26 12-26 28v14l-8 10h34z" fill="#efe6ff" />
          <path d="M36 70a9 9 0 0018 0z" fill="#b99cf5" />
          <path d="M70 12l4-8M80 22l8-4M82 36l8 0" stroke="#a78bfa" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <div>
          <h1>Notifications</h1>
          <p>Stay connected, never miss an update!</p>
        </div>
        <button className="nt-gear" onClick={() => go('settings')} aria-label="Settings"><Settings size={20} /></button>
      </section>

      <div className="nt-body">
        <div className="nt-tabs" role="tablist">
          {TABS.map(([id, label, Ic]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}><Ic size={15} /> {label}</button>
          ))}
        </div>

        {err && <p className="msg error">{err}</p>}

        <div className="nt-list">
          {loading && <p className="d-sub">Loading…</p>}
          {!loading && !err && shown.length === 0 && (
            <div className="d-empty"><Bell size={22} /><p>{rows.length === 0 ? 'Nothing yet. Activity on your posts, network and business shows up here.' : 'Nothing in this tab yet.'}</p></div>
          )}
          {shown.map((n) => {
            const k = KIND[n.type] || { icon: Bell, text: 'sent an update' };
            const a = people[n.actor_id];
            const Icon = k.icon;
            return (
              <button key={n.id} className={`nt-card ${n.read_at ? '' : 'unread'}`} onClick={() => open(n)}>
                {!n.read_at && <i className="nt-dot" />}
                <span className="nt-av">
                  <Avatar url={a?.avatar_url} name={a?.full_name || 'Member'} />
                  <span className="nt-ico"><Icon size={11} /></span>
                </span>
                <span className="nt-main">
                  <span className="nt-text">{k.system ? <b>{k.text}</b> : <><b>{a?.full_name || 'Someone'}</b> {k.text}</>}</span>
                  <small>{ago(n.created_at)}{n.preview ? <> <em>•</em> “{n.preview}”</> : null}</small>
                </span>
                <ChevronRight size={18} />
              </button>
            );
          })}
        </div>

        <div className="nt-stay">
          <Megaphone size={26} />
          <p><b>Stay Updated</b><span>New activity shows up here instantly.</span></p>
          <button disabled={unread === 0} onClick={markAll}>{unread > 0 ? <><CheckCheck size={14} /> Mark all read</> : 'All caught up'}</button>
        </div>
      </div>
    </div>
  );
}