import { ArrowRight, Sparkles, Users, Building2, CalendarDays, Briefcase, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { QUICK_ACTIONS } from '../../data/nav';
import { supabase } from '../../lib/supabase';
import { useConnections, PersonCard } from '../People.jsx';

function Empty({ icon: Icon, text }) {
  return (
    <div className="d-empty">
      <Icon size={22} />
      <p>{text}</p>
    </div>
  );
}

function Block({ title, onMore, children }) {
  return (
    <section className="d-block">
      <div className="d-block-head">
        <h3>{title}</h3>
        {onMore && (
          <button className="d-link" onClick={onMore}>
            See all
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Suggested({ user }) {
  const conn = useConnections(user.id);
  const [people, setPeople] = useState([]);

  useEffect(() => {
    supabase
      .from('profiles')
      .select('id,full_name,avatar_url,bio')
      .not('full_name', 'is', null)
      .neq('id', user.id)
      .order('created_at', { ascending: false })
      .limit(12)
      .then(({ data }) => setPeople(data || []))
      .catch(() => {});
  }, [user.id]);

  const list = people.filter((p) => conn.rel(p.id).state === 'none').slice(0, 3);
  if (list.length === 0) return <Empty icon={Users} text="People you may know will appear here." />;
  return (
    <div className="d-list tight">
      {list.map((p) => <PersonCard key={p.id} p={p} conn={conn} />)}
    </div>
  );
}

export default function HomeView({ user, requests = 0, name, completion, workspace, go, onAction }) {
  const stats =
    workspace === 'business'
      ? [['0', 'Orders'], ['0', 'Enquiries'], ['₹0', 'Revenue']]
      : [['0', 'Connections'], ['0', 'Profile views'], ['0', 'Messages']];

  return (
    <div className="d-home">
      <section className="d-hero">
        <div>
          <p className="d-hero-sub">Welcome back,</p>
          <h2>{name} 👋</h2>
          <div className="d-progress" aria-label={`Profile ${completion}% complete`}>
            <span style={{ width: `${completion}%` }} />
          </div>
          <p className="d-hero-sub">
            Profile {completion}% complete
            {completion < 100 && (
              <>
                {' · '}
                <button className="d-link light" onClick={() => go('profile')}>
                  Finish it
                </button>
              </>
            )}
          </p>
        </div>
      </section>

      {requests > 0 && (
        <button className="d-ai" onClick={() => go('network')}>
          <span className="d-ai-icon"><Users size={22} /></span>
          <span className="d-ai-text">
            <b>{requests} connection {requests === 1 ? 'request' : 'requests'}</b>
            <small>Tap to review</small>
          </span>
          <ArrowRight size={18} />
        </button>
      )}

      <button className="d-ai" onClick={() => go('ai')}>
        <span className="d-ai-icon"><Sparkles size={22} /></span>
        <span className="d-ai-text">
          <b>Ask Connections AI</b>
          <small>Business ideas, posts, replies and more</small>
        </span>
        <ArrowRight size={18} />
      </button>

      <section className="d-stats">
        {stats.map(([v, l]) => (
          <div className="d-stat" key={l}>
            <b>{v}</b>
            <span>{l}</span>
          </div>
        ))}
      </section>

      <Block title="Quick actions">
        <div className="d-quick">
          {QUICK_ACTIONS.map((a) => (
            <button key={a.id} className="d-quick-item" onClick={() => onAction(a)}>
              <span><a.icon size={22} /></span>
              {a.label}
            </button>
          ))}
        </div>
      </Block>

      <div className="d-cols">
        <Block title="Suggested connections" onMore={() => go('network')}>
          <Suggested user={user} />
        </Block>
        <Block title="Trending businesses" onMore={() => go('explore')}>
          <Empty icon={Building2} text="Popular businesses near you will appear here." />
        </Block>
        <Block title="Upcoming events" onMore={() => go('events')}>
          <Empty icon={CalendarDays} text="Events you may like will appear here." />
        </Block>
        <Block title="Latest opportunities" onMore={() => go('jobs')}>
          <Empty icon={Briefcase} text="Jobs and partnerships will appear here." />
        </Block>
        <Block title="Recent messages" onMore={() => go('messages')}>
          <Empty icon={MessageCircle} text="Your conversations will appear here." />
        </Block>
      </div>
    </div>
  );
}
