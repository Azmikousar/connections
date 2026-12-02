import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send, MessageCircle, Check, CheckCheck, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { chatError, timeLabel } from '../../lib/chat';
import Avatar from '../Avatar.jsx';

/* ---------- One conversation ---------- */
function ChatView({ id, user, onBack, onRead }) {
  const [conv, setConv] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [state, setState] = useState('loading'); // loading | ok | error
  const [err, setErr] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [pic, setPic] = useState(null);
  const endRef = useRef(null);

  const markRead = useCallback(async () => {
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('conversation_id', id)
      .neq('sender_id', user.id)
      .is('read_at', null);
    onRead();
  }, [id, user.id, onRead]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const c = await supabase
        .from('conversations')
        .select('*, business:businesses(id,name,logo_url)')
        .eq('id', id)
        .maybeSingle();
      if (!alive) return;
      if (c.error || !c.data) { setErr(c.error ? chatError(c.error) : 'Conversation not found.'); return setState('error'); }
      const m = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: true }).limit(300);
      if (!alive) return;
      if (m.error) { setErr(chatError(m.error)); return setState('error'); }
      setConv(c.data);
      const otherId = c.data.customer_id === user.id ? c.data.owner_id : c.data.customer_id;
      const pr = await supabase.from('profiles').select('avatar_url').eq('id', otherId).maybeSingle();
      if (alive) setPic((c.data.customer_id === user.id && c.data.business?.logo_url) || pr.data?.avatar_url || null);
      setMsgs(m.data || []);
      setState('ok');
      markRead();
    })();

    // Live: new messages and read receipts
    const channel = supabase
      .channel(`chat-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (p) => {
        setMsgs((cur) => (cur.some((x) => x.id === p.new.id) ? cur : [...cur, p.new]));
        if (p.new.sender_id !== user.id) markRead();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (p) => {
        setMsgs((cur) => cur.map((x) => (x.id === p.new.id ? { ...x, read_at: p.new.read_at } : x)));
      })
      .subscribe();

    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [id, user.id, markRead]);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ block: 'end' });
  }, [msgs.length, state]);

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setErr('');
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: id, sender_id: user.id, body })
      .select()
      .single();
    setSending(false);
    if (error) return setErr(chatError(error));
    setText('');
    setMsgs((cur) => (cur.some((x) => x.id === data.id) ? cur : [...cur, data]));
  };

  const back = <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Messages</button>;
  if (state === 'loading') return <div>{back}<p className="d-sub">Loading…</p></div>;
  if (state === 'error') return <div>{back}<p className="msg error">{err}</p></div>;

  const iAmCustomer = conv.customer_id === user.id;
  const title = iAmCustomer ? conv.business?.name : conv.customer_name || 'Customer';
  const subtitle = iAmCustomer ? 'Business' : `About ${conv.business?.name || 'your business'}`;

  return (
    <div className="d-chat">
      <div className="d-chat-head">
        <button className="d-icon" onClick={onBack} aria-label="Back to messages"><ArrowLeft size={20} /></button>
        <Avatar url={pic} name={title || ''} />
        <div>
          <b>{title}</b>
          <small>{subtitle}</small>
        </div>
      </div>

      <div className="d-chat-body">
        {msgs.length === 0 && <p className="d-chat-hint">Say hello 👋 Your messages are private between you and {iAmCustomer ? 'the business' : 'the customer'}.</p>}
        {msgs.map((m) => {
          const mine = m.sender_id === user.id;
          return (
            <div key={m.id} className={`d-bubble ${mine ? 'me' : 'them'}`}>
              <p>{m.body}</p>
              <span>
                {timeLabel(m.created_at)}
                {mine && (m.read_at ? <CheckCheck size={14} aria-label="Read" /> : <Check size={14} aria-label="Sent" />)}
              </span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {err && <p className="msg error">{err}</p>}
      <form className="d-composer" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" maxLength={2000} autoComplete="off" />
        <button className="d-send" disabled={!text.trim() || sending} aria-label="Send"><Send size={20} /></button>
      </form>
    </div>
  );
}

/* ---------- Conversation list ---------- */
export default function MessagesView({ user, chatId, onChat, onUnread, go, online }) {
  const [rows, setRows] = useState([]);
  const [unread, setUnread] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [pics, setPics] = useState({});
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const c = await supabase
      .from('conversations')
      .select('id,customer_id,owner_id,customer_name,last_message,last_message_at,business:businesses(id,name,logo_url)')
      .order('last_message_at', { ascending: false });
    setLoading(false);
    if (c.error) return setErr(chatError(c.error));
    setErr('');
    setRows(c.data || []);
    const ids = [...new Set((c.data || []).map((r) => (r.customer_id === user.id ? r.owner_id : r.customer_id)))];
    if (ids.length) {
      const pr = await supabase.from('profiles').select('id,avatar_url').in('id', ids);
      setPics(Object.fromEntries((pr.data || []).map((x) => [x.id, x.avatar_url])));
    }
    const u = await supabase.from('messages').select('conversation_id').is('read_at', null).neq('sender_id', user.id);
    const map = {};
    (u.data || []).forEach((r) => { map[r.conversation_id] = (map[r.conversation_id] || 0) + 1; });
    setUnread(map);
  }, [user.id]);

  useEffect(() => {
    if (chatId) return undefined;
    load();
    const ch = supabase
      .channel('msg-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => { load(); onUnread(); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [chatId, load, onUnread]);

  if (chatId) return <ChatView key={chatId} id={chatId} user={user} onBack={() => onChat(null)} onRead={onUnread} />;

  const nameOf = (r) => (r.customer_id === user.id ? r.business?.name : r.customer_name || 'Customer') || '';
  const shown = rows.filter((r) => !q.trim() || `${nameOf(r)} ${r.last_message || ''}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="ms-list">
      <section className="ms-hero">
        <h1>Messages</h1>
        <p>Chat with businesses and customers.</p>
      </section>

      <label className="ms-search">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search conversations…" />
      </label>

      {err && <p className="msg error">{err}</p>}
      <div className="ms-rows">
        {loading && <p className="d-sub">Loading…</p>}
        {shown.map((r) => {
          const iAmCustomer = r.customer_id === user.id;
          const otherId = iAmCustomer ? r.owner_id : r.customer_id;
          const title = nameOf(r);
          const n = unread[r.id] || 0;
          const pic = (iAmCustomer && r.business?.logo_url) || pics[otherId] || null;
          const on = online && online.has && online.has(otherId);
          return (
            <button key={r.id} className={`ms-row ${n ? 'unread' : ''}`} onClick={() => onChat(r.id)}>
              <span className="ms-av"><Avatar url={pic} name={title} /><i className={on ? 'on' : ''} /></span>
              <span className="ms-main">
                <b>{title}</b>
                <small>{!iAmCustomer && r.business?.name ? `About ${r.business.name} · ` : ''}{r.last_message || 'Say hello 👋'}</small>
              </span>
              <span className="ms-side">
                <em>{timeLabel(r.last_message_at)}</em>
                {n > 0 && <i className="ms-dot">{n > 9 ? '9+' : n}</i>}
              </span>
            </button>
          );
        })}
      </div>

      {!loading && (
        <section className="ms-end">
          <svg viewBox="0 0 200 140" aria-hidden="true">
            <ellipse cx="100" cy="124" rx="70" ry="7" fill="#e5dbfb" />
            <path d="M104 40c28-8 60 6 64 30 3 20-12 36-34 40l-6 16-16-14c-22-2-40-14-42-32-2-20 12-34 34-40z" fill="#d8ccfa" />
            <path d="M60 30c30-12 66 0 70 26 3 22-14 40-40 44l-12 20-6-18c-22-4-36-18-36-34 0-18 8-30 24-38z" fill="#6d28d9" />
            <circle cx="62" cy="62" r="6" fill="#fff" /><circle cx="82" cy="58" r="6" fill="#fff" /><circle cx="102" cy="54" r="6" fill="#fff" />
            <path d="M138 22l4-10M150 28l10-6M154 40l12-2" stroke="#6d28d9" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <h3>{rows.length === 0 ? 'No Messages Yet' : 'No More Messages'}</h3>
          <p>Start a conversation and connect with your network.</p>
          <button onClick={() => (go ? go('network', { tab: 'connected' }) : null)}><MessageCircle size={18} /> New Message</button>
        </section>
      )}
    </div>
  );
}
