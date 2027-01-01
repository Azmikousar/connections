import { useCallback, useEffect, useState } from 'react';
import {
  Menu, Bell, Search, X, ChevronDown, Plus, Home as HomeIcon, Compass, MessageCircle,
  UserRound, LogOut, Check, User, Building2, Target,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { NAV, GROUPS, LIVE, CREATE_ACTIONS, byId } from '../data/nav';
import HomeView from './views/HomeView.jsx';
import ExploreView from './views/ExploreView.jsx';
import ProfileView from './views/ProfileView.jsx';
import MyBusinessView from './views/MyBusinessView.jsx';
import BusinessPage from './views/BusinessPage.jsx';
import MemberProfile from './views/MemberProfile.jsx';
import MessagesView from './views/MessagesView.jsx';
import NetworkView from './views/NetworkView.jsx';
import FeedView from './views/FeedView.jsx';
import MarketplaceView from './views/MarketplaceView.jsx';
import LeadsView from './views/LeadsView.jsx';
import AnalyticsView from './views/AnalyticsView.jsx';
import JobsView from './views/JobsView.jsx';
import EventsView from './views/EventsView.jsx';
import LearningView from './views/LearningView.jsx';
import PartnershipsView from './views/PartnershipsView.jsx';
import ConnectionsServicesView from './views/ConnectionsServicesView.jsx';
import WalletView from './views/WalletView.jsx';
import ReferralsView from './views/ReferralsView.jsx';
import MembershipView from './views/MembershipView.jsx';
import AdminView from './views/AdminView.jsx';
import AiHubView from './views/AiHubView.jsx';
import NotificationsView from './views/NotificationsView.jsx';
import ReelsView from './views/ReelsView.jsx';
import SettingsView from './views/SettingsView.jsx';
import Placeholder from './views/Placeholder.jsx';
import BusinessHome from './views/BusinessHome.jsx';
import '../dashboard.css';
import '../business-theme.css';

// which side-menu items each mode shows (everything else stays reachable, just not listed)
const HIDE_IN = {
  personal: new Set(['mybusiness', 'leads', 'analytics', 'services', 'partnerships']),
  business: new Set(['feed', 'events', 'learning', 'referrals']),
};
const BIZ_TABS = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'mybusiness', label: 'Business', icon: Building2 },
  { id: 'create', label: 'Create', icon: Plus },
  { id: 'leads', label: 'Leads', icon: Target },
  { id: 'messages', label: 'Messages', icon: MessageCircle },
];

const TABS = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'create', label: 'Create', icon: Plus },
  { id: 'messages', label: 'Messages', icon: MessageCircle },
  { id: 'profile', label: 'Profile', icon: UserRound },
];

export default function Dashboard({ session }) {
  const user = session.user;
  const [profile, setProfile] = useState(null);
  const [view, setView] = useState('home');
  const [workspace, setWorkspaceState] = useState(() => {
    try { return localStorage.getItem('cn_mode') === 'business' ? 'business' : 'personal'; } catch (e) { return 'personal'; }
  });
  const switchMode = (m) => {
    setWorkspaceState(m);
    try { localStorage.setItem('cn_mode', m); } catch (e) { /* ignore */ }
    setWsOpen(false);
    if (HIDE_IN[m].has(view) || view === 'member' || view === 'business') { setIntent(null); setChatId(null); setView('home'); }
    window.scrollTo({ top: 0 });
  };
  useEffect(() => {
    document.documentElement.classList.toggle('mode-business', workspace === 'business');
    return () => document.documentElement.classList.remove('mode-business');
  }, [workspace]);
  const [wsOpen, setWsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [online, setOnline] = useState(() => new Set());

  // who is using the app right now (Realtime presence)
  useEffect(() => {
    let ch;
    try {
      ch = supabase.channel('online-users', { config: { presence: { key: user.id } } });
      ch.on('presence', { event: 'sync' }, () => setOnline(new Set(Object.keys(ch.presenceState()))));
      ch.subscribe((status) => { if (status === 'SUBSCRIBED') ch.track({ at: Date.now() }); });
    } catch { /* presence is optional */ }
    return () => { if (ch) supabase.removeChannel(ch); };
  }, [user.id]);
  const [exploreType, setExploreType] = useState('businesses');
  const [intent, setIntent] = useState(null);
  const [bizId, setBizId] = useState(null);
  const [chatId, setChatId] = useState(null);
  const [unread, setUnread] = useState(0);
  const [requests, setRequests] = useState(0);
  const [notifs, setNotifs] = useState(0);
  const [from, setFrom] = useState('explore');
  const [isAdmin, setIsAdmin] = useState(false);

  const loadProfile = useCallback(() => {
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!data) {
          // First visit: make sure there is a profile row so others can find this person
          const fullName = user.user_metadata?.full_name || user.user_metadata?.name || null;
          await supabase.from('profiles').upsert({ id: user.id, full_name: fullName });
          const again = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
          setProfile(again.data);
          return;
        }
        setProfile(data);
      })
      .catch(() => {});
  }, [user.id]);

  useEffect(loadProfile, [loadProfile]);

  // Admin entry only shows for people listed in the admins table
  useEffect(() => {
    supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle().then(({ data }) => setIsAdmin(!!data), () => {});
  }, [user.id]);

  // Apply a referral link the person arrived with (once)
  useEffect(() => {
    if (!profile || profile.referred_by) return;
    let code = null;
    try { code = localStorage.getItem('cn_ref'); } catch (e) { /* ignore */ }
    if (!code) return;
    try { localStorage.removeItem('cn_ref'); } catch (e) { /* ignore */ }
    supabase.rpc('claim_referral', { p_code: code }).then(({ data, error }) => {
      if (!error && data != null) setToast(`Referral applied: +₹${data} credits`);
    }, () => {});
  }, [profile]);

  // Unread message count (badge), kept fresh by realtime
  const refreshUnread = useCallback(async () => {
    try {
      const { count } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null)
        .neq('sender_id', user.id);
      setUnread(count || 0);
    } catch (e) {
      /* messaging tables may not exist yet */
    }
  }, [user.id]);

  // Unread notifications (bell badge), live
  const refreshNotifs = useCallback(async () => {
    try {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null);
      setNotifs(count || 0);
    } catch (e) {
      /* notifications table may not exist yet */
    }
  }, []);

  useEffect(() => {
    refreshNotifs();
    const ch = supabase
      .channel('notif-badge')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, refreshNotifs)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [refreshNotifs, user.id]);

  // Pending connection requests (badge)
  const refreshRequests = useCallback(async () => {
    try {
      const { count } = await supabase
        .from('connections')
        .select('id', { count: 'exact', head: true })
        .eq('addressee_id', user.id)
        .eq('status', 'pending');
      setRequests(count || 0);
    } catch (e) {
      /* network table may not exist yet */
    }
  }, [user.id]);

  useEffect(() => { refreshRequests(); }, [refreshRequests, view]);

  useEffect(() => {
    refreshUnread();
    const ch = supabase
      .channel('unread-badge')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, refreshUnread)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [refreshUnread]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const name = profile?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'there';
  const completion = 20 + (name && name !== user.email?.split('@')[0] ? 20 : 0) + (profile?.bio ? 20 : 0) + (profile?.avatar_url ? 20 : 0) + (profile?.headline ? 10 : 0) + (profile?.location ? 10 : 0);

  const go = (id, opts = null) => {
    let target = id;
    if (id === 'services') {
      setExploreType('services');
      target = 'explore';
    } else if (id === 'explore') {
      setExploreType(opts && opts.type ? opts.type : 'businesses');
    }
    setIntent(opts);
    setChatId(opts && opts.chatId ? opts.chatId : null);
    setView(target);
    setMenuOpen(false);
    setCreateOpen(false);
    window.scrollTo({ top: 0 });
  };

  const onAction = (a) => {
    setCreateOpen(false);
    if (a.to) return go(a.to);
    if (a.id === 'business' || a.id === 'service') return go('mybusiness', { create: a.id === 'business' });
    if (a.id === 'post') return go('profile', { create: true });
    if (a.id === 'job') return go('jobs', { post: true });
    if (a.id === 'event') return go('events', { create: true });
    if (a.id === 'product') {
      setToast('Open your business and tap Products to add one');
      return go('mybusiness');
    }
    setToast(`${a.label} is coming in Phase ${a.phase}`);
  };

  const openBusiness = (id) => {
    setFrom(view === 'business' ? from : view);
    setBizId(id);
    setView('business');
    window.scrollTo({ top: 0 });
  };

  // Shared links look like /?b=<business id>
  useEffect(() => {
    const b = new URLSearchParams(window.location.search).get('b');
    if (b && /^[0-9a-f-]{36}$/i.test(b)) {
      setBizId(b);
      setFrom('home');
      setView('business');
    }
  }, []);

  const openChat = (id) => go('messages', id ? { chatId: id } : null);

  const onSoon = (label) => setToast(`${label} is coming soon`);

  const activeId = view === 'business' ? 'explore' : view === 'explore' && exploreType === 'services' ? 'services' : view;

  let screen;
  if (view === 'home' && workspace === 'business') screen = <BusinessHome user={user} name={name} go={go} />;
  else if (view === 'home') screen = <HomeView user={user} requests={requests} name={name} completion={completion} workspace={workspace} go={go} onAction={onAction} />;
  else if (view === 'explore') screen = <ExploreView key={`${exploreType}-${intent && intent.q ? intent.q : ''}`} user={user} initialType={exploreType} initialQuery={intent && intent.q ? intent.q : ''} go={go} onAction={onAction} onOpen={openBusiness} />;
  else if (view === 'mybusiness') screen = <MyBusinessView key={intent ? 'new' : 'list'} user={user} intent={intent} onOpen={openBusiness} onChat={openChat} go={go} />;
  else if (view === 'notifications') screen = <NotificationsView user={user} go={go} onChanged={refreshNotifs} />;
  else if (view === 'feed') screen = <FeedView user={user} name={name} avatarUrl={profile?.avatar_url} go={go} />;
  else if (view === 'network') screen = <NetworkView key={intent && intent.tab ? intent.tab : 'n'} intent={intent} user={user} go={go} online={online} onChanged={refreshRequests} />;
  else if (view === 'marketplace') screen = <MarketplaceView user={user} name={name} intent={intent} onOpenBusiness={openBusiness} onChat={openChat} onToast={setToast} go={go} />;
  else if (view === 'jobs') screen = <JobsView key={intent ? 'i' : 'n'} user={user} name={name} intent={intent} onOpenBusiness={openBusiness} onChat={openChat} onToast={setToast} />;
  else if (view === 'events') screen = <EventsView key={intent ? 'i' : 'n'} user={user} name={name} intent={intent} onToast={setToast} />;
  else if (view === 'learning') screen = <LearningView key={intent ? 'i' : 'n'} user={user} name={name} intent={intent} onToast={setToast} />;
  else if (view === 'partnerships') screen = <PartnershipsView key={intent ? 'i' : 'n'} user={user} name={name} intent={intent} onOpenBusiness={openBusiness} onChat={openChat} onToast={setToast} />;
  else if (view === 'ccservices') screen = <ConnectionsServicesView key={intent ? 'i' : 'n'} user={user} name={name} intent={intent} isAdmin={isAdmin} onToast={setToast} />;
  else if (view === 'wallet') screen = <WalletView user={user} go={go} />;
  else if (view === 'referrals') screen = <ReferralsView user={user} onToast={setToast} />;
  else if (view === 'membership') screen = <MembershipView user={user} go={go} onToast={setToast} />;
  else if (view === 'admin') screen = <AdminView user={user} />;
  else if (view === 'ai') screen = <AiHubView go={go} onToast={setToast} />;
  else if (view === 'leads') screen = <LeadsView user={user} onChat={openChat} go={go} />;
  else if (view === 'analytics') screen = <AnalyticsView user={user} />;
  else if (view === 'messages') screen = <MessagesView user={user} chatId={chatId} onChat={openChat} onUnread={refreshUnread} go={go} online={online} />;
  else if (view === 'member' && intent && intent.id) screen = <MemberProfile key={intent.id} id={intent.id} user={user} from={intent.from} go={go} onChat={openChat} />;
  else if (view === 'business')
    screen = <BusinessPage key={bizId} id={bizId} user={user} senderName={name} onBack={() => go(from === 'business' ? 'explore' : from)} onToast={setToast} onChat={openChat} />;
  else if (view === 'profile')
    screen = <ProfileView key={intent && intent.create ? 'create' : 'p'} intent={intent} user={user} profile={profile} name={name} completion={completion} onSaved={loadProfile} onSoon={onSoon} go={go} onToast={setToast} />;
  else if (view === 'reels') screen = <ReelsView key={intent && intent.startId ? intent.startId : 'r'} startId={intent && intent.startId} user={user} onClose={() => go('feed')} onToast={setToast} />;
  else if (view === 'settings') screen = <SettingsView user={user} name={name} onSoon={onSoon} go={go} />;
  else screen = <Placeholder section={byId[view]} go={go} />;

  const sideNav = (
    <nav className="d-nav" aria-label="Main">
      {GROUPS.map((g) => (
        <div key={g} className="d-group">
          <p>{g}</p>
          {NAV.filter((n) => n.group === g && (!n.adminOnly || isAdmin) && !HIDE_IN[workspace].has(n.id)).map(({ id, label, icon: Icon }) => (
            <button key={id} className={`d-item ${activeId === id ? 'on' : ''}`} onClick={() => go(id)}>
              <Icon size={19} />
              <span>{label}</span>
              {!LIVE.has(id) && <em>Soon</em>}
              {id === 'messages' && unread > 0 && <i className="d-dot">{unread > 9 ? '9+' : unread}</i>}
              {id === 'network' && requests > 0 && <i className="d-dot">{requests > 9 ? '9+' : requests}</i>}
              {id === 'notifications' && notifs > 0 && <i className="d-dot">{notifs > 9 ? '9+' : notifs}</i>}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );

  return (
    <div className={`d-app ${workspace === 'business' ? 'mode-business' : ''} ${view === 'messages' && chatId ? 'chatting' : ''}`}>
      {/* Desktop sidebar */}
      <aside className="d-side">
        <img className="d-logo" src="/logo-full.png" alt="Connections" />
        {sideNav}
        <button className="d-item out" onClick={() => supabase.auth.signOut()}>
          <LogOut size={19} /> <span>Sign out</span>
        </button>
      </aside>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="d-overlay" onClick={() => setMenuOpen(false)}>
          <aside className="d-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="d-drawer-head">
              <img src="/logo-icon.png" alt="Connections" />
              <button className="d-icon" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button>
            </div>
            {sideNav}
          </aside>
        </div>
      )}

      <div className={`d-body ${view === 'explore' || view === 'feed' ? 'ex-top' : ''} ${view === 'profile' ? 'ex-top pf-top' : ''} ${view === 'home' ? 'ex-top hm-top' : ''}`}>
        <header className="d-top">
          <button className="d-icon d-menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>

          <div className="d-ws">
            <button className={`d-ws-btn ${workspace === 'business' ? 'biz' : ''}`} onClick={() => setWsOpen(!wsOpen)}>
              {workspace === 'personal' ? <User size={16} /> : <Building2 size={16} />}
              {workspace === 'personal' ? 'Personal' : 'My Business'}
              <ChevronDown size={16} />
            </button>
            {wsOpen && (
              <div className="d-ws-menu">
                {[['personal', 'Personal', User, 'Connect with people, find services and opportunities'], ['business', 'My Business', Building2, 'Promote your business, find customers and grow']].map(([id, label, Icon, sub]) => (
                  <button key={id} onClick={() => switchMode(id)}>
                    <Icon size={16} /> <span className="ws-t"><b>{label}</b><small>{sub}</small></span> {workspace === id && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="d-top-search">
            <Search size={17} />
            <input placeholder="Search people, businesses, services…" onFocus={() => go('explore')} />
          </label>

          <div className="d-top-right">
            <button className="d-icon rel" onClick={() => go('notifications')} aria-label="Notifications">
              <Bell size={20} />
              {notifs > 0 && <i className="d-dot corner">{notifs > 9 ? '9+' : notifs}</i>}
            </button>
            <button className="avatar" onClick={() => go('profile')} aria-label="Profile">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : name.trim().charAt(0).toUpperCase()}</button>
          </div>
        </header>

        <main className="d-main">{screen}</main>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="d-tabs" aria-label="Primary">
        {(workspace === 'business' ? BIZ_TABS : TABS).map(({ id, label, icon: Icon }) =>
          id === 'create' ? (
            <button key={id} className="d-create" onClick={() => setCreateOpen(true)} aria-label="Create">
              <Icon size={26} />
            </button>
          ) : (
            <button key={id} className={`d-tab ${view === id ? 'on' : ''}`} onClick={() => go(id)}>
              <Icon size={22} />
              <span>{label}</span>
              {id === 'messages' && unread > 0 && <i className="d-dot tab">{unread > 9 ? '9+' : unread}</i>}
            </button>
          )
        )}
      </nav>

      {/* Create sheet */}
      {createOpen && (
        <div className="d-overlay center" onClick={() => setCreateOpen(false)}>
          <div className="d-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="d-sheet-head">
              <h3>Create</h3>
              <button className="d-icon" onClick={() => setCreateOpen(false)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="d-sheet-grid">
              {CREATE_ACTIONS.map((a) => (
                <button key={a.id} onClick={() => onAction(a)}>
                  <span><a.icon size={22} /></span>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {toast && <div className="d-toast" role="status">{toast}</div>}
    </div>
  );
}