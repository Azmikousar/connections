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
  { icon: UserRound, label: 'My profile', go: 'profile' },
  { icon: Crown, label: 'Membership', go: 'membership' },
  { icon: Wallet, label: 'Wallet', go: 'wallet' },
  { icon: Gift, label: 'Referrals', go: 'referrals' },
];

export default function SettingsView({ user, name, onSoon, go }) {
  return (
    <div className="d-settings">
      <h2 className="d-title">Settings</h2>
      <p className="d-sub">{name} · {user.email}</p>

      <section className="d-rows">
        <h3>Shortcuts</h3>
        {SHORTCUTS.map(({ icon: Icon, label, go: to }) => (
          <button key={label} className="d-row" onClick={() => go(to)}>
            <Icon size={20} /><span>{label}</span><ChevronRight size={18} />
          </button>
        ))}
      </section>

      <section className="d-rows">
        <h3>Account & privacy</h3>
        {ACCOUNT.map(({ icon: Icon, label }) => (
          <button key={label} className="d-row" onClick={() => onSoon(label)}>
            <Icon size={20} /><span>{label}</span><ChevronRight size={18} />
          </button>
        ))}
        <button className="d-row out" onClick={() => supabase.auth.signOut()}>
          <LogOut size={20} /><span>Sign out</span>
        </button>
      </section>
    </div>
  );
}
