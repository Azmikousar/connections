import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, MapPin, Phone, Mail, Globe, Share2, MessageSquare, MessageCircle, X, Wrench } from 'lucide-react';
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

  return (
    <div className="d-bizpage">
      {back}

      {biz.cover_url && <img className="d-cover" src={biz.cover_url} alt="" />}

      <section className="d-pcard">
        <Avatar url={biz.logo_url} name={biz.name} big square />
        <h2>
          {biz.name} {biz.verified && <ShieldCheck size={20} className="d-verified" aria-label="Verified" />}
        </h2>
        <p className="d-sub">
          {biz.category?.name || 'Uncategorised'}
          {biz.city && <> · <MapPin size={13} /> {biz.city}</>}
        </p>
        {biz.rating_count > 0 && (
          <p className="d-rating-line"><Stars value={Number(biz.rating_avg)} size={15} /> <b>{Number(biz.rating_avg).toFixed(1)}</b> ({biz.rating_count})</p>
        )}
        <div className="d-roles">
          <span className="d-badge">{STATUS[biz.status]}</span>
        </div>
        <div className="d-biz-actions">
          {mine ? (
            <span className="d-sub">This is your business.</span>
          ) : (
            <>
              <button className="btn btn-primary d-small solid" disabled={closed} onClick={startChat}>
                <MessageCircle size={17} /> Message
              </button>
              <button className="btn btn-outline d-small" disabled={closed} onClick={() => setEnquiry({ service: null })}>
                <MessageSquare size={17} /> Enquiry
              </button>
            </>
          )}
          <button className="btn btn-outline d-small" onClick={share}><Share2 size={17} /> Share</button>
        </div>
      </section>

      {biz.about && (
        <section className="d-pform">
          <h3>About</h3>
          <p className="d-about">{biz.about}</p>
        </section>
      )}

      {(biz.phone || biz.email || site) && (
        <section className="d-rows">
          <h3>Contact</h3>
          {biz.phone && <a className="d-row" href={`tel:${biz.phone.replace(/[^+\d]/g, '')}`}><Phone size={20} /><span>{biz.phone}</span></a>}
          {biz.email && <a className="d-row" href={`mailto:${biz.email}`}><Mail size={20} /><span>{biz.email}</span></a>}
          {site && <a className="d-row" href={site} target="_blank" rel="noopener noreferrer"><Globe size={20} /><span>{biz.website}</span></a>}
        </section>
      )}

      <h3 className="d-h">Services</h3>
      {services.length === 0 && <div className="d-empty"><Wrench size={22} /><p>No services listed yet.</p></div>}
      <div className="d-list tight">
        {services.map((s) => (
          <div className="d-card" key={s.id}>
            <div className="d-card-main">
              <b>{s.title}</b>
              <small>{s.category?.name || 'Uncategorised'} · {priceText(s)} · {s.mode === 'both' ? 'Online & in person' : s.mode === 'online' ? 'Online' : 'In person'}</small>
              {s.description && <p>{s.description}</p>}
            </div>
            {!mine && !closed && (
              <div className="d-card-actions">
                <button className="btn btn-outline d-small" onClick={() => setEnquiry({ service: s })}>
                  {s.pricing_type === 'quote' ? 'Get quote' : 'Enquire'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <ReviewsSection business={biz} user={user} mine={mine} onChanged={load} />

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
