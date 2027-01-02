import { useEffect, useState } from 'react';
import { Building2, Store, Wrench, Target, TrendingUp, Sparkles, Briefcase, Handshake, Wallet, Crown, Compass, ArrowRight } from 'lucide-react';

const TILES = [
  { id: 'mybusiness', label: 'My Business', text: 'Profiles, services and team', icon: Building2 },
  { id: 'leads', label: 'Leads', text: 'Enquiries and follow-ups', icon: Target },
  { id: 'analytics', label: 'Analytics', text: 'Views, reach and growth', icon: TrendingUp },
  { id: 'marketplace', label: 'Marketplace', text: 'Products and orders', icon: Store },
  { id: 'ccservices', label: 'Home Services', text: 'Jobs, earnings and payouts', icon: Wrench },
  { id: 'jobs', label: 'Hire & Jobs', text: 'Post jobs, see applicants', icon: Briefcase },
  { id: 'partnerships', label: 'Partnerships', text: 'Partners and suppliers', icon: Handshake },
  { id: 'ai', label: 'AI Hub', text: 'Posts, replies, proposals', icon: Sparkles },
  { id: 'wallet', label: 'Wallet', text: 'Earnings and payments', icon: Wallet },
  { id: 'membership', label: 'Membership', text: 'Business Pro plans', icon: Crown },
  { id: 'explore', label: 'Find customers', text: 'Search people and businesses', icon: Compass },
];

export default function BizHome({ user, name, go, db }) {
  const [count, setCount] = useState(null);
  useEffect(() => {
    db.from('businesses').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).then(({ count: c, error }) => setCount(error ? null : c));
  }, [user.id]);
  const first = (name || '').trim().split(/\s+/)[0] || 'there';
  return (
    <div className="bz-home">
      <section className="bz-hero">
        <h1>Hi {first}, welcome to Business mode</h1>
        <p>Manage your business, customers and earnings in one place. Switch back to Personal any time from the top left.</p>
        <button onClick={() => go('mybusiness')}>{count === 0 ? 'Create your business profile' : 'Open My Business'} <ArrowRight size={14} /></button>
      </section>
      {count === 0 && (
        <section className="bz-empty">
          <Building2 size={22} />
          <div><b>Create Your Business Profile</b><small>Add your business name, category, logo, description, location and contact details. You can create more than one business.</small></div>
          <button onClick={() => go('mybusiness', { create: true })}>Start</button>
        </section>
      )}
      <h2>Your business tools</h2>
      <div className="bz-grid">
        {TILES.map(({ id, label, text, icon: Icon }) => (
          <button key={id} onClick={() => go(id)}>
            <span><Icon size={18} /></span>
            <b>{label}</b>
            <small>{text}</small>
          </button>
        ))}
      </div>
    </div>
  );
}