import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, BadgeCheck, MapPin, Phone, Mail, Globe, Share2, MessageSquare, MessageCircle, X, Wrench, MoreVertical, Star, Building2, Smartphone, Palette, Code, Info, Users, Clock, CalendarDays, Link2, ArrowRight, Briefcase } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { priceText, dbError } from '../../lib/db';
import { openConversation, chatError } from '../../lib/chat';
import Avatar from '../Avatar.jsx';
import Stars from '../Stars.jsx';
import ReviewsSection from './ReviewsSection.jsx';

const STATUS = { active: 'Open', temporarily_closed: 'Temporarily closed', permanently_closed: 'Permanently closed' };

// Only allow real web links (blocks javascript:, data:, etc.)
function safeUrl(u) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : `https://${u}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function EnquiryModal({ business, service, user, senderName, onClose, onSent }) {
  const [message, setMessage] = useState(service ? `Hi, I'm interested in "${service.title}". ` : '');
  const [contact, setContact] = useState(user.email || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('enquiries').insert({
      business_id: business.id,
      service_id: service?.id || null,
      sender_id: user.id,
      sender_name: senderName,
      sender_contact: contact.trim() || null,
      message: message.trim(),
    });
    setBusy(false);
    if (error) setErr(/does not exist|schema cache|relation/i.test(error.message)
      ? 'Enquiries are not set up yet. Run supabase/phase1b_enquiries.sql in the Supabase SQL Editor.'
      : dbError(error));
    else onSent();
  };

  return (
    <div className="d-overlay center" onClick={onClose}>
      <form className="d-sheet form" onClick={(e) => e.stopPropagation()} onSubmit={send}>
        <div className="d-sheet-head">
          <h3>{service ? 'Request this service' : 'Send an enquiry'}</h3>
          <button type="button" className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="d-sub">To {business.name}{service ? ` · ${service.title}` : ''}</p>
        <label className="d-field"><span>Your message *</span>
          <textarea rows={4} required maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell them what you need…" /></label>
        <label className="d-field"><span>How should they reach you?</span>
          <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Phone or email" maxLength={120} /></label>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy || !message.trim()}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
    </div>
  );
}

export default function BusinessPage({ id, user, senderName, onBack, onToast, onChat }) {
  const [biz, setBiz] = useState(null);
  const [services, setServices] = useState([]);
  const [state, setState] = useState('loading'); // loading | ok | missing | error
  const [err, setErr] = useState('');
  const [enquiry, setEnquiry] = useState(null); // null | { service }
  const [tab, setTab] = useState('services');
  const [showAll, setShowAll] = useState(false);
  const [top, setTop] = useState(null);
  const [more, setMore] = useState(false);
  const refs = { about: useRef(null), services: useRef(null), reviews: useRef(null) };
  const goTab = (t) => { setTab(t); refs[t].current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  const load = useCallback(async () => {
    const b = await supabase.from('businesses').select('*, category:categories(name)').eq('id', id).maybeSingle();
    if (b.error) { setErr(dbError(b.error)); return setState('error'); }
    if (!b.data) return setState('missing');
    const s = await supabase.from('services').select('*, category:categories(name)')
      .eq('business_id', id).eq('active', true).order('created_at', { ascending: false });
    setBiz(b.data);
    if (b.data.owner_id !== user.id) {
      // count one view per visitor per day (silent if analytics isn't set up yet)
      supabase.from('business_views').upsert({ business_id: id, viewer_id: user.id }, { onConflict: 'business_id,viewer_id,day', ignoreDuplicates: true }).then(() => {}, () => {});
    }
    setServices(s.data || []);
    const rv = await supabase.from('reviews').select('rating,comment,created_at,author_id').eq('business_id', id).order('created_at', { ascending: false }).limit(1);
    if (!rv.error && rv.data && rv.data[0]) {
      const pr = await supabase.from('profiles').select('full_name,avatar_url').eq('id', rv.data[0].author_id).maybeSingle();
      setTop({ ...rv.data[0], who: pr.data || {} });
    } else setTop(null);
    setState('ok');
  }, [id, user.id]);

  useEffect(() => { load(); }, [load]);

  const share = async () => {
    const url = `${window.location.origin}/?b=${id}`;
    try {
      if (navigator.share) await navigator.share({ title: biz.name, text: `${biz.name} on Connections`, url });
      else { await navigator.clipboard.writeText(url); onToast('Link copied'); }
    } catch (e) {
      if (e && e.name !== 'AbortError') onToast(url);
    }
  };

  const startChat = async () => {
    try {
      const cid = await openConversation({ businessId: biz.id, ownerId: biz.owner_id, customerId: user.id, customerName: senderName });
      onChat(cid);
    } catch (e) {
      onToast(chatError(e));
    }
  };

  const back = (
    <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Back</button>
  );

  if (state === 'loading') return <div>{back}<p className="d-sub">Loading…</p></div>;
  if (state === 'error') return <div>{back}<p className="msg error">{err}</p></div>;
  if (state === 'missing')
    return <div>{back}<div className="d-results"><p>Business not found</p><small>It may have been removed.</small></div></div>;

  const mine = biz.owner_id === user.id;
  const site = biz.website ? safeUrl(biz.website) : null;
  const closed = biz.status !== 'active';
  const tags = services.slice(0, 4).map((x) => x.title);
  const hasRating = biz.rating_count > 0;
  const copyLink = async () => {
    setMore(false);
    const url = `${window.location.origin}/?b=${id}`;
    try { await navigator.clipboard.writeText(url); onToast('Link copied'); } catch { onToast(url); }
  };
  const since = biz.created_at ? new Date(biz.created_at).getFullYear() : null;

  return (
    <div className="d-bizpage bv">
      <div className="bv-bar">
        <button className="bv-round" onClick={onBack} aria-label="Back"><ArrowLeft size={18} /></button>
        <h2>Business View</h2>
        <div className="bv-bar-r">
          <button className="bv-round" onClick={share} aria-label="Share"><Share2 size={17} /></button>
          <div className="bv-morewrap">
            <button className="bv-round" onClick={() => setMore(!more)} aria-label="More"><MoreVertical size={17} /></button>
            {more && <div className="bv-menu"><button onClick={copyLink}><Link2 size={14} /> Copy link</button></div>}
          </div>
        </div>
      </div>

      {biz.cover_url && <section className="bv-cover" style={{ backgroundImage: `url(${biz.cover_url})` }} aria-label="Cover" />}

      <section className="bv-id">
        <span className="bv-logo">{biz.logo_url ? <img src={biz.logo_url} alt="" /> : <Briefcase size={34} />}</span>
        <div className="bv-id-txt">
          <h2>{biz.name}{biz.verified && <BadgeCheck size={18} className="bv-ver" aria-label="Verified" />}</h2>
          {biz.city && <p><MapPin size={14} /> {biz.city}</p>}
          {hasRating && <p><Star size={14} fill="#f5a623" stroke="#f5a623" /> <b>{Number(biz.rating_avg).toFixed(1)}</b> <span>({biz.rating_count} {biz.rating_count === 1 ? 'Review' : 'Reviews'})</span></p>}
          <div className="bv-chips">
            {biz.category?.name && <span>{biz.category.name}</span>}
            <span className={closed ? 'off' : ''}>{STATUS[biz.status]}</span>
          </div>
        </div>
      </section>

      {!mine && (
        <div className="bv-actions">
          <button className="bv-msg" disabled={closed} onClick={startChat}><MessageCircle size={16} /> Message</button>
          <button disabled={closed} onClick={() => setEnquiry({ service: null })}><MessageSquare size={16} /> Enquiry</button>
        </div>
      )}

      <div className="bv-tabs" role="tablist">
        {[['services', 'Services'], ['reviews', 'Reviews'], ['about', 'About']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => goTab(k)}>{l}</button>
        ))}
      </div>

      <div className="bv-sec" ref={refs.services}><h3><Wrench size={20} /> Our Services</h3><i /></div>
      {services.length === 0 && <div className="d-empty"><Wrench size={22} /><p>No services listed yet.</p></div>}
      <div className="bv-grid">
        {services.map((sv) => {
          const Ic = /app|mobile/i.test(sv.title) ? Smartphone : /web|site|online/i.test(sv.title) ? Globe : /design|ui|ux/i.test(sv.title) ? Palette : /dev|code|software/i.test(sv.title) ? Code : Wrench;
          const can = !mine && !closed;
          return (
            <div className="bv-svc" key={sv.id}>
              <span className="bv-svc-ico"><Ic size={22} /></span>
              <b>{sv.title}</b>
              {sv.description && <p>{sv.description}</p>}
              <small>{priceText(sv)} · {sv.mode === 'both' ? 'Online & in person' : sv.mode === 'online' ? 'Online' : 'In person'}</small>
              {can && <button className="bv-go" onClick={() => setEnquiry({ service: sv })} aria-label={sv.pricing_type === 'quote' ? 'Get quote' : 'Enquire'}><ArrowRight size={16} /></button>}
            </div>
          );
        })}
      </div>

      <div className="bv-sec" ref={refs.reviews}>
        <h3><Star size={20} /> Reviews</h3><i />
        <button className="bv-all" onClick={() => setShowAll(!showAll)}>{showAll ? 'Hide' : hasRating ? 'See all' : 'Write a review'} <ArrowRight size={15} /></button>
      </div>
      {hasRating && (
        <section className="bv-rev">
          <div className="bv-rev-sum">
            <b>{Number(biz.rating_avg).toFixed(1)}</b>
            <Stars value={Number(biz.rating_avg)} size={16} />
            <span>{biz.rating_count} {biz.rating_count === 1 ? 'review' : 'reviews'}</span>
          </div>
          {top && (
            <div className="bv-rev-one">
              <Avatar url={top.who.avatar_url} name={top.who.full_name || 'Customer'} />
              <div>
                <strong>{top.who.full_name || 'Customer'}</strong>
                <Stars value={top.rating} size={14} />
                {top.comment && <p>{top.comment}</p>}
                <small><CalendarDays size={13} /> {new Date(top.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
              </div>
            </div>
          )}
        </section>
      )}
      {(showAll || !hasRating) && <div className="bv-reviews"><ReviewsSection business={biz} user={user} mine={mine} onChanged={load} /></div>}

      <div className="bv-sec" ref={refs.about}><h3><Info size={20} /> About</h3><i /></div>
      <section className="bv-card">
        <span className="bv-ico"><Building2 size={30} /></span>
        <p className="bv-about">{biz.about || 'This business has not added a description yet.'}</p>
      </section>

      <section className="bv-stats">
        <div><Wrench size={18} /><b>{services.length}</b><span>Services</span></div>
        <div><Star size={18} /><b>{hasRating ? Number(biz.rating_avg).toFixed(1) : '–'}</b><span>Rating</span></div>
        <div><Users size={18} /><b>{biz.rating_count || 0}</b><span>Reviews</span></div>
        <div><CalendarDays size={18} /><b>{since || '–'}</b><span>Listed since</span></div>
      </section>

      {(biz.phone || biz.email) && (
        <div className="bv-cta">
          {biz.phone && <a className="solid" href={`tel:${biz.phone.replace(/[^+\d]/g, '')}`}><Phone size={17} /><span>{biz.phone}</span></a>}
          {biz.email && <a href={`mailto:${biz.email}`}><Mail size={17} /><span>{biz.email}</span></a>}
        </div>
      )}
      {site && <a className="bv-site" href={site} target="_blank" rel="noopener noreferrer"><Globe size={16} /> {biz.website}</a>}

      {enquiry && (
        <EnquiryModal
          business={biz}
          service={enquiry.service}
          user={user}
          senderName={senderName}
          onClose={() => setEnquiry(null)}
          onSent={() => { setEnquiry(null); onToast('Enquiry sent. The business will contact you.'); }}
        />
      )}
    </div>
  );
}
