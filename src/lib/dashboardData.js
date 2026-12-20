import {
  Home, Compass, Users, Newspaper, MessageSquare, Store, Target, Briefcase, CalendarDays,
  GraduationCap, Link2, Sparkles, Bell, Building2, Wallet, Gift, BarChart3, Crown, Settings,
  UserRound, Pencil, Package, FileText, Megaphone, Wrench,
} from 'lucide-react';

// `ready: true` = built. Everything else opens a "coming soon" page with the description below.
export const MENU = [
  {
    group: 'Main',
    items: [
      { id: 'home', label: 'Home', icon: Home, ready: true },
      { id: 'explore', label: 'Explore', icon: Compass, ready: true },
      { id: 'network', label: 'Network', icon: Users, text: 'Send connection requests, follow businesses, find experts, investors, suppliers and collaborators.' },
      { id: 'feed', label: 'Social Feed', icon: Newspaper, text: 'Posts, photos, reels, stories, polls, articles and business announcements.' },
      { id: 'messages', label: 'Messages', icon: MessageSquare, text: 'One-to-one and group chat, business chat, files, voice messages and calls.' },
      { id: 'notifications', label: 'Notifications', icon: Bell, text: 'Likes, comments, requests, orders, bookings, enquiries and security alerts in one place.' },
    ],
  },
  {
    group: 'Business',
    items: [
      { id: 'business', label: 'My Business', icon: Building2, ready: true },
      { id: 'ccservices', label: 'Connections Services', icon: Sparkles, ready: true },
      { id: 'homeservices', label: 'Home Services', icon: Wrench, ready: true },
      { id: 'marketplace', label: 'Marketplace', icon: Store, text: 'Buy and sell physical and digital products with orders, reviews and secure payments.' },
      { id: 'leads', label: 'Leads', icon: Target, text: 'Customer enquiries, follow-ups, sales pipeline and conversion tracking.' },
      { id: 'analytics', label: 'Analytics', icon: BarChart3, text: 'Profile views, reach, orders, revenue and growth reports.' },
    ],
  },
  {
    group: 'Opportunities',
    items: [
      { id: 'jobs', label: 'Jobs & Careers', icon: Briefcase, text: 'Find or post jobs, freelance projects and internships with applicant tracking.' },
      { id: 'events', label: 'Events', icon: CalendarDays, text: 'Create and join events, webinars and meetups with registration and tickets.' },
      { id: 'learning', label: 'Learning', icon: GraduationCap, text: 'Courses, tutorials, live classes and certificates.' },
      { id: 'partnerships', label: 'Partnerships', icon: Link2, text: 'Find business partners, co-founders, investors, suppliers and distributors.' },
    ],
  },
  {
    group: 'Grow',
    items: [
      { id: 'ai', label: 'AI Hub', icon: Sparkles, text: 'Business ideas, content writing, sales replies and productivity tools powered by AI.' },
      { id: 'wallet', label: 'Wallet', icon: Wallet, text: 'Earnings, transactions, invoices and withdrawals through a compliant payment provider.' },
      { id: 'referrals', label: 'Referrals', icon: Gift, text: 'Invite friends and businesses and track your rewards.' },
      { id: 'membership', label: 'Membership', icon: Crown, text: 'Free, Prime and Business Pro plans with subscription management.' },
    ],
  },
  {
    group: 'Account',
    items: [
      { id: 'profile', label: 'Profile', icon: UserRound, ready: true },
      { id: 'settings', label: 'Settings', icon: Settings, text: 'Privacy, security, two-factor authentication, devices and account deletion.' },
    ],
  },
];

export const ITEMS = MENU.flatMap((g) => g.items);
export const findItem = (id) => ITEMS.find((i) => i.id === id);

// Quick-action / Create-menu entries. `go` opens a page, `form` opens a form on that page.
export const ACTIONS = {
  post: { id: 'post', label: 'Create post', icon: Pencil, go: 'feed' },
  product: { id: 'product', label: 'Add product', icon: Package, go: 'marketplace' },
  service: { id: 'service', label: 'Add service', icon: Wrench, go: 'business', form: 'service' },
  business: { id: 'business', label: 'Create business', icon: Building2, go: 'business', form: 'business' },
  job: { id: 'job', label: 'Post a job', icon: Briefcase, go: 'jobs' },
  event: { id: 'event', label: 'Create event', icon: CalendarDays, go: 'events' },
  article: { id: 'article', label: 'Publish article', icon: FileText, go: 'feed' },
  ad: { id: 'ad', label: 'Start advertisement', icon: Megaphone, go: 'analytics' },
  find: { id: 'find', label: 'Find customers', icon: Target, go: 'leads' },
  ask: { id: 'ask', label: 'Ask AI', icon: Sparkles, go: 'ai' },
};

export const CREATE_MENU = ['post', 'product', 'service', 'business', 'job', 'event', 'article', 'ad'].map((k) => ACTIONS[k]);
export const QUICK_ACTIONS = ['business', 'product', 'service', 'post', 'job', 'find', 'event', 'ask'].map((k) => ACTIONS[k]);

export const isDbMissing = (err) =>
  !!err && /does not exist|schema cache|could not find|relation/i.test(err.message || '');