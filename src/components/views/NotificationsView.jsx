import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, UserPlus, UserCheck, Inbox, Bell, CheckCheck, ShoppingBag, Star, Briefcase, CalendarDays, GraduationCap, Handshake, Gift } from 'lucide-react';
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
  referral: { icon: Gift, text: 'joined with your referral code', to: 'referrals' },
  review: { icon: Star, text: 'reviewed your business', to: 'mybusiness' },
  order_new: { icon: ShoppingBag, text: 'placed an order with your business', to: 'mybusiness' },
  order_update: { icon: ShoppingBag, text: 'updated an order', to: 'marketplace', opts: { tab: 'orders' } },
};

function ago(iso) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function NotificationsView({ user, go, onChanged }) {
  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const peopleRef = useRef({});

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

  return (
    <div>
      <div className="d-form-head">
        <h2 className="d-title">Notifications</h2>
        {unread > 0 && (
          <button className="btn btn-outline d-small" onClick={markAll}><CheckCheck size={16} /> Mark all read</button>
        )}
      </div>
      <p className="d-sub">Likes, comments, requests and enquiries.</p>

      {err && <p className="msg error">{err}</p>}

      <div className="d-list tight">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && (
          <div className="d-empty"><Bell size={22} /><p>Nothing yet. Activity on your posts, network and business shows up here.</p></div>
        )}
        {rows.map((n) => {
          const k = KIND[n.type] || { icon: Bell, text: 'sent an update' };
          const a = people[n.actor_id];
          const Icon = k.icon;
          return (
            <button key={n.id} className={`d-notif ${n.read_at ? '' : 'unread'}`} onClick={() => open(n)}>
              <span className="d-notif-av">
                <Avatar url={a?.avatar_url} name={a?.full_name || 'Member'} />
                <span className="d-notif-ico"><Icon size={12} /></span>
              </span>
              <span className="d-notif-main">
                <span><b>{a?.full_name || 'Someone'}</b> {k.text}</span>
                {n.preview && <small>“{n.preview}”</small>}
              </span>
              <span className="d-notif-time">{ago(n.created_at)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
