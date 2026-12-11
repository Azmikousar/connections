import {
  LogOut, ShieldCheck, Lock, Bell, Eye, Download, Trash2, ChevronRight, Crown, Wallet, Gift, UserRound,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

const ACCOUNT = [
  { icon: Lock, label: 'Change password & two-factor' },
  { icon: Eye, label: 'Privacy controls' },
  { icon: Bell, label: 'Notification preferences' },
  { icon: ShieldCheck, label: 'Login history & devices' },
  { icon: Download, label: 'Download my data' },
  { icon: Trash2, label: 'Deactivate or delete account' },
];

const SHORTCUTS = [
  { icon: UserRound, label: 'My Profile', go: 'profile' },
  { icon: Crown, label: 'Membership', go: 'membership' },
  { icon: Wallet, label: 'Wallet', go: 'wallet' },
  { icon: Gift, label: 'Referrals', go: 'referrals' },
];

export default function SettingsView({ user, name, onSoon, go }) {
  return (
    <div className="dk st">
      <section className="dk-hero">
        <div>
          <h1>Settings</h1>
          <p>{name}<br />{user.email || user.phone}</p>
        </div>
        <svg viewBox="0 0 150 110" className="dk-art" aria-hidden="true">
          <circle cx="86" cy="56" r="40" fill="#8b5cf6" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="80" y="8" width="12" height="16" rx="3" fill="#8b5cf6" transform={`rotate(${a} 86 56)`} />)}
          <circle cx="86" cy="56" r="20" fill="#3b1480" /><circle cx="86" cy="56" r="9" fill="#c4b5fd" />
          <circle cx="30" cy="30" r="10" fill="#a78bfa" /><circle cx="30" cy="30" r="4" fill="#3b1480" />
        </svg>
      </section>

      <section className="st-card">
        <h3>Shortcuts</h3>
        <div className="st-quick">
          {SHORTCUTS.map(({ icon: Icon, label, go: to }) => (
            <button key={label} onClick={() => go(to)}><span><Icon size={20} /></span>{label}</button>
          ))}
        </div>
      </section>

      <section className="st-card">
        <h3>Account &amp; privacy</h3>
        {ACCOUNT.map(({ icon: Icon, label }) => (
          <button key={label} className="st-row" onClick={() => onSoon(label)}>
            <span><Icon size={18} /></span><b>{label}</b><ChevronRight size={18} />
          </button>
        ))}
      </section>

      <button className="st-out" onClick={() => supabase.auth.signOut()}><LogOut size={19} /> Sign out</button>
    </div>
  );
}
