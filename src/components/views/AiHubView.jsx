import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles, ArrowLeft, Lightbulb, Type, ClipboardList, PenLine, Megaphone, MessageSquare, Handshake,
  FileText, UserRound, GraduationCap, Copy, RefreshCw, Trash2, Send, History as HistoryIcon, Wand2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { setupError } from '../../lib/util';

// Calls the server function (the AI key never reaches the browser)
async function callAi(tool, messages) {
  const { data } = await supabase.auth.getSession();
  const token = data.session && data.session.access_token;
  let res;
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ tool, messages }),
    });
  } catch (e) {
    throw new Error('Could not reach the AI service. Check your connection.');
  }
  let body = null;
  try { body = await res.json(); } catch (e) { /* not JSON */ }
  if (!res.ok) {
    throw new Error((body && body.error) || (res.status === 404 ? 'The AI service is not deployed yet. Add the api/ai.js file on GitHub and redeploy.' : `The AI request failed (code ${res.status}). ${res.status >= 500 ? 'The server function crashed: check api/ai.js on GitHub and the Vercel logs.' : ''}`));
  }
  return body;
}

const TONES = ['Friendly', 'Professional', 'Persuasive', 'Casual', 'Formal'];

// The instructions for each tool live on the server (api/ai.js); here we only collect the details.
const TOOLS = [
  { id: 'ideas', icon: Lightbulb, title: 'Business ideas', desc: 'Ideas that fit your interests, budget and city.', fields: [
    { k: 'interests', label: 'Your skills and interests', area: true, ph: 'e.g. cooking, social media, teaching kids' },
    { k: 'budget', label: 'Budget (₹)', ph: 'e.g. 50,000' },
    { k: 'city', label: 'City', ph: 'e.g. Hyderabad' }] },
  { id: 'names', icon: Type, title: 'Business names', desc: 'Names and taglines for your business.', fields: [
    { k: 'about', label: 'What does the business do?', area: true, ph: 'e.g. home-baked cakes and snacks' },
    { k: 'vibe', label: 'Vibe', ph: 'e.g. warm, modern, premium' }] },
  { id: 'plan', icon: ClipboardList, title: 'Business plan', desc: 'A clear plan outline with a 90-day action list.', fields: [
    { k: 'idea', label: 'Your business idea', area: true },
    { k: 'customers', label: 'Who are your customers?', ph: 'e.g. working parents' },
    { k: 'city', label: 'City', ph: 'e.g. Pune' }] },
  { id: 'post', icon: PenLine, title: 'Social post writer', desc: 'Captions and posts for any platform.', fields: [
    { k: 'topic', label: 'What is the post about?', area: true },
    { k: 'platform', label: 'Platform', select: ['Instagram', 'LinkedIn', 'Facebook', 'WhatsApp status', 'X (Twitter)'] },
    { k: 'tone', label: 'Tone', select: TONES }] },
  { id: 'ad', icon: Megaphone, title: 'Ad copy', desc: 'Headlines and descriptions that sell.', fields: [
    { k: 'product', label: 'Product or service', area: true },
    { k: 'audience', label: 'Target audience', ph: 'e.g. college students' },
    { k: 'offer', label: 'Offer (optional)', ph: 'e.g. 20% off this week' }] },
  { id: 'reply', icon: MessageSquare, title: 'Customer reply', desc: 'Reply to a customer message politely.', fields: [
    { k: 'message', label: 'Customer message', area: true },
    { k: 'context', label: 'About your business and the facts to use', area: true, ph: 'Prices, hours, policies…' },
    { k: 'tone', label: 'Tone', select: TONES }] },
  { id: 'proposal', icon: Handshake, title: 'Proposal draft', desc: 'A professional proposal for a client.', fields: [
    { k: 'client', label: 'Client', ph: 'Name or company' },
    { k: 'service', label: 'What will you do for them?', area: true },
    { k: 'price', label: 'Price and timeline', ph: 'e.g. ₹40,000, 3 weeks' }] },
  { id: 'summary', icon: FileText, title: 'Summarise', desc: 'Meeting notes or documents into key points.', fields: [
    { k: 'text', label: 'Paste your text', area: true, big: true, ph: 'Paste meeting notes or a document…' }] },
  { id: 'resume', icon: UserRound, title: 'Resume builder', desc: 'A clean resume from your background.', fields: [
    { k: 'role', label: 'Role you want', ph: 'e.g. Sales manager' },
    { k: 'background', label: 'Your background', area: true, big: true, ph: 'Work, education, skills, achievements, contact details…' }] },
  { id: 'interview', icon: GraduationCap, title: 'Interview prep', desc: 'Likely questions with answer outlines.', fields: [
    { k: 'role', label: 'Role', ph: 'e.g. Accountant' },
    { k: 'level', label: 'Level', select: ['Fresher', '1–3 years', '3–7 years', '7+ years'] }] },
];

const buildPrompt = (tool, v) =>
  `${tool.title} request:\n` + tool.fields.map((f) => `${f.label}: ${(v[f.k] || (f.select ? f.select[0] : '')).toString().trim() || '(not given)'}`).join('\n');

const histError = (e) => setupError(e, 'The AI Hub', 'phase16_ai.sql');

function Usage({ status }) {
  if (!status) return null;
  return <small className="d-ai-usage">{status.used} of {status.limit} AI requests used today</small>;
}

async function save(tool, title, input, output) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  await supabase.from('ai_history').insert({ user_id: data.user.id, tool, title, input: input.slice(0, 6000), output: output.slice(0, 20000) });
}

/* ---------- A tool ---------- */
function ToolRunner({ tool, status, setStatus, onBack, onToast, go }) {
  const [v, setV] = useState({});
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const Icon = tool.icon;

  const run = async (e) => {
    if (e) e.preventDefault();
    setBusy(true);
    setErr('');
    const prompt = buildPrompt(tool, v);
    try {
      const r = await callAi(tool.id, [{ role: 'user', content: prompt }]);
      setOut(r.text);
      setStatus({ ...(status || {}), used: r.used, limit: r.limit });
      save(tool.id, tool.title, prompt, r.text).catch(() => {});
    } catch (ex) {
      setErr(ex.message);
    }
    setBusy(false);
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(out); onToast('Copied'); } catch (e) { onToast('Select the text and copy it'); }
  };

  const first = tool.fields.find((f) => !f.select);
  const ready = first ? (v[first.k] || '').trim().length > 1 : true;

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> AI Hub</button>
      <h2 className="d-title"><Icon size={22} /> {tool.title}</h2>
      <p className="d-sub">{tool.desc}</p>
      <form className="d-pform" onSubmit={run}>
        {tool.fields.map((f) => (
          <label className="d-field" key={f.k}><span>{f.label}</span>
            {f.select ? (
              <select value={v[f.k] || f.select[0]} onChange={set(f.k)}>{f.select.map((o) => <option key={o}>{o}</option>)}</select>
            ) : f.area ? (
              <textarea rows={f.big ? 8 : 3} maxLength={5000} value={v[f.k] || ''} onChange={set(f.k)} placeholder={f.ph} />
            ) : (
              <input maxLength={300} value={v[f.k] || ''} onChange={set(f.k)} placeholder={f.ph} />
            )}
          </label>
        ))}
        <button className="btn btn-primary" disabled={busy || !ready}><Wand2 size={16} /> {busy ? 'Writing…' : out ? 'Generate again' : 'Generate'}</button>
        <Usage status={status} />
      </form>
      {err && <p className="msg error">{err}</p>}
      {busy && <p className="d-sub">The AI is writing. This can take 10–20 seconds…</p>}
      {out && (
        <section className="d-pform">
          <div className="d-form-head">
            <h3>Result</h3>
            <div className="d-card-actions">
              <button className="btn btn-outline d-small" onClick={copy}><Copy size={14} /> Copy</button>
              <button className="btn btn-outline d-small" onClick={run} disabled={busy}><RefreshCw size={14} /> Redo</button>
            </div>
          </div>
          <div className="d-ai-out">{out}</div>
          {tool.id === 'post' && <button className="btn btn-outline" onClick={async () => { await copy(); go('profile', { create: true }); }}>Copy and open post creator</button>}
          <small className="d-note">AI can make mistakes. Check facts, prices and names before you use this. It is saved in your History.</small>
        </section>
      )}
    </div>
  );
}

/* ---------- Chat ---------- */
function Chat({ status, setStatus, onBack }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef(null);
  useEffect(() => { if (end.current) end.current.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);

  const send = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    const next = [...msgs, { role: 'user', content: t }];
    setMsgs(next);
    setText('');
    setBusy(true);
    setErr('');
    try {
      const r = await callAi('chat', next.slice(-10));
      setMsgs([...next, { role: 'assistant', content: r.text }]);
      setStatus({ ...(status || {}), used: r.used, limit: r.limit });
    } catch (ex) {
      setErr(ex.message);
    }
    setBusy(false);
  };

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> AI Hub</button>
      <h2 className="d-title"><Sparkles size={22} /> Ask AI</h2>
      <p className="d-sub">Ask about your business, marketing, pricing or career. Each message uses one request.</p>
      <div className="d-ai-chat">
        {msgs.length === 0 && <p className="d-sub">Try: “How do I price my home-baked cakes?”</p>}
        {msgs.map((m, i) => <div key={i} className={`d-ai-msg ${m.role}`}>{m.content}</div>)}
        {busy && <div className="d-ai-msg assistant">Thinking…</div>}
        <div ref={end} />
      </div>
      {err && <p className="msg error">{err}</p>}
      <form className="d-ai-compose" onSubmit={send}>
        <textarea rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }} />
        <button className="d-send" disabled={busy || !text.trim()} aria-label="Send"><Send size={18} /></button>
      </form>
      <Usage status={status} />
      {msgs.length > 0 && <button className="d-link" onClick={() => setMsgs([])}>Start a new chat</button>}
    </div>
  );
}

/* ---------- History ---------- */
function History({ onToast }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('ai_history').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) setErr(histError(error)); else { setErr(''); setRows(data || []); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const remove = async (r) => {
    await supabase.from('ai_history').delete().eq('id', r.id);
    load();
  };
  const copy = async (r) => {
    try { await navigator.clipboard.writeText(r.output); onToast('Copied'); } catch (e) { onToast('Select the text and copy it'); }
  };
  return (
    <div className="d-list">
      {err && <p className="msg error">{err}</p>}
      {!rows && !err && <p className="d-sub">Loading…</p>}
      {rows && rows.length === 0 && <div className="d-empty"><HistoryIcon size={22} /><p>Your AI results are saved here.</p></div>}
      {(rows || []).map((r) => (
        <div className="d-card col" key={r.id}>
          <div className="d-card-main">
            <b>{r.title || r.tool}</b>
            <small>{new Date(r.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small>
            {open === r.id && <div className="d-ai-out">{r.output}</div>}
          </div>
          <div className="d-card-actions wrap">
            <button className="btn btn-outline d-small" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Hide' : 'View'}</button>
            <button className="btn btn-outline d-small" onClick={() => copy(r)}><Copy size={14} /> Copy</button>
            <button className="d-icon" onClick={() => remove(r)} aria-label="Delete"><Trash2 size={16} /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Main ---------- */
export default function AiHubView({ go, onToast }) {
  const [tab, setTab] = useState('tools'); // tools | history
  const [mode, setMode] = useState(null); // null | 'chat' | tool id
  const [status, setStatus] = useState(null);

  useEffect(() => {
    supabase.rpc('ai_status').then(({ data }) => { if (data) setStatus(data); }, () => {});
  }, []);

  const tool = TOOLS.find((t) => t.id === mode);
  if (mode === 'chat') return <Chat status={status} setStatus={setStatus} onBack={() => setMode(null)} />;
  if (tool) return <ToolRunner tool={tool} status={status} setStatus={setStatus} onBack={() => setMode(null)} onToast={onToast} go={go} />;

  return (
    <div>
      <h2 className="d-title"><Sparkles size={22} /> AI Hub</h2>
      <p className="d-sub">AI tools to build, write, sell and plan.</p>
      <Usage status={status} />

      <div className="d-tabsbar" role="tablist">
        {[['tools', 'Tools'], ['history', 'History']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'history' ? <History onToast={onToast} /> : (
        <>
          <button className="d-ai" onClick={() => setMode('chat')}>
            <span className="d-ai-icon"><Sparkles size={22} /></span>
            <span className="d-ai-text"><b>Ask AI anything</b><small>Chat about business, marketing or your career</small></span>
          </button>
          <div className="d-aitools">
            {TOOLS.map((t) => (
              <button key={t.id} className="d-aitool" onClick={() => setMode(t.id)}>
                <span><t.icon size={22} /></span>
                <b>{t.title}</b>
                <small>{t.desc}</small>
              </button>
            ))}
          </div>
          <p className="d-note">AI can make mistakes, so check important details. Your requests are sent to an AI service to produce the answer.</p>
        </>
      )}
    </div>
  );
}