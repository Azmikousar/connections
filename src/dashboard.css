import { ArrowLeft } from 'lucide-react';

const ART = {
  enq: (
    <svg viewBox="0 0 140 110" aria-hidden="true">
      <ellipse cx="70" cy="98" rx="48" ry="7" fill="#e5dbfb" />
      <rect x="22" y="28" width="94" height="62" rx="12" fill="#8b5cf6" />
      <path d="M22 40l47 30 47-30" fill="none" stroke="#ede4ff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="86" y="62" width="34" height="30" rx="9" fill="#fff" />
      <path d="M95 74l8 7 9-11" fill="none" stroke="#6d28d9" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  svc: (
    <svg viewBox="0 0 140 110" aria-hidden="true">
      <ellipse cx="70" cy="100" rx="40" ry="6" fill="#e5dbfb" />
      <path d="M62 8h16l3 12 9 4 11-6 11 11-6 11 4 9 12 3v16l-12 3-4 9 6 11-11 11-11-6-9 4-3 12H62l-3-12-9-4-11 6-11-11 6-11-4-9-12-3V58l12-3 4-9-6-11 11-11 11 6 9-4z" transform="translate(-4 -4) scale(0.82) translate(14 8)" fill="#7c3aed" />
      <circle cx="70" cy="54" r="22" fill="#5b21b6" />
      <circle cx="70" cy="54" r="15" fill="#fff" />
      <path d="M62 54l6 6 11-12" fill="none" stroke="#6d28d9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  prod: (
    <svg viewBox="0 0 140 110" aria-hidden="true">
      <ellipse cx="70" cy="100" rx="40" ry="6" fill="#e5dbfb" />
      <path d="M50 38c0-22 40-22 40 0" fill="none" stroke="#5b21b6" strokeWidth="7" strokeLinecap="round" />
      <path d="M32 38h76l6 56a8 8 0 0 1-8 9H34a8 8 0 0 1-8-9z" fill="#7c3aed" />
      <path d="M52 60h36l-5 18H57z" fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="60" cy="86" r="3" fill="#fff" /><circle cx="80" cy="86" r="3" fill="#fff" />
      <path d="M108 20l6-8M116 28l10-4M118 40l10 0" stroke="#7c3aed" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  ),
};

export default function MbHero({ art, title, text, onBack }) {
  return (
    <section className="mb-subhero">
      <div>
        <button className="mb-subback" onClick={onBack}><ArrowLeft size={16} /> My Business</button>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      <span className="mb-subart">{ART[art]}</span>
    </section>
  );
}

export async function shareBusiness(business, onDone) {
  const url = `${window.location.origin}/?b=${business.id}`;
  try {
    if (navigator.share) await navigator.share({ title: business.name, text: `${business.name} on Connections`, url });
    else { await navigator.clipboard.writeText(url); if (onDone) onDone('Link copied'); }
  } catch (e) {
    if (e && e.name !== 'AbortError' && onDone) onDone(url);
  }
}
