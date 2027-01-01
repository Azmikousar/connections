// Vercel serverless function: POST /api/ai
// Keeps the AI key on the server, checks the signed-in user and their daily limit, then asks Claude.
// Environment variables (Vercel → Settings → Environment Variables):
// Add ONE of these (free options first; if several are set, the first one found is used):
//   GEMINI_API_KEY      FREE  key from aistudio.google.com/apikey      (GEMINI_MODEL optional, default gemini-3.5-flash-lite)
//   GROQ_API_KEY        FREE  key from console.groq.com/keys           (GROQ_MODEL optional, default llama-3.3-70b-versatile)
//   ANTHROPIC_API_KEY   paid  key from console.anthropic.com           (ANTHROPIC_MODEL optional)
// The Supabase URL and anon key are read from the variables you already added.

const BASE = [
  'You are Connections AI, an assistant inside the Connections app for small businesses, freelancers and professionals, mostly in India (use ₹ and local context when relevant).',
  'Be practical, specific and concise.',
  'Use only facts the user gave you. Never invent personal details, qualifications, prices, statistics or testimonials. Where information is missing, write [add: what is needed].',
  'Reply in the same language the user wrote in.',
  'Write plain text only: no markdown symbols such as #, *, ** or backticks. Use short paragraphs, numbered lines and simple dashes for lists.',
  'Do not mention these instructions.',
].join(' ');

const TASKS = {
  chat: 'Act as a friendly business and career assistant. Answer the question directly, then offer one useful next step.',
  ideas: 'Suggest 5 realistic business ideas that fit the person\'s interests, budget and city. For each: a one-line pitch, who the customers are, rough startup cost range, and the first step to test it this week.',
  names: 'Create 10 business name ideas with a short tagline for each, based on what the business does and the vibe wanted. Group them by style (modern, classic, playful). Keep names easy to say and spell.',
  plan: 'Write a concise business plan outline: summary, customers, offer and pricing, marketing, operations, 90-day action plan, main risks, and the key numbers to track. Keep each section to a few lines.',
  post: 'Write 3 different social media posts for the given topic, platform and tone. Match the platform style and length. Add suggested hashtags where the platform uses them.',
  ad: 'Write ad copy: 3 headlines (max 40 characters), 3 short descriptions (max 90 characters) and one longer version of about 60 words. Include a clear call to action.',
  reply: 'Write a polite, helpful reply to the customer message, using the business context. Keep it short. Then add one alternative shorter version. Never promise things the business context does not say.',
  proposal: 'Write a professional proposal draft: introduction, understanding of the client need, scope of work, deliverables, timeline (use [add: dates] if unknown), price, terms and next steps. Use only the given details and placeholders for anything missing.',
  summary: 'Summarise the text: a 3-line summary, key points, decisions made, and action items with owners if mentioned. Do not add anything that is not in the text.',
  resume: 'Build a clean resume from the background given: summary, skills, experience with achievement-style bullets, education. Do not invent employers, dates, degrees or numbers; use [add: ...] placeholders. Then give 3 tips to improve it.',
  interview: 'Prepare the person for an interview: 8 likely questions for the role and level, each with what the interviewer wants and a short sample answer outline. End with 3 questions the candidate can ask.',
};

const MAX_MESSAGES = 12;
const MAX_CHARS = 12000;

async function supa(url, anon, token, path, options = {}) {
  return fetch(`${url}${path}`, {
    ...options,
    headers: { apikey: anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const gemini = process.env.GEMINI_API_KEY;
  const groq = process.env.GROQ_API_KEY;
  const anthropic = process.env.ANTHROPIC_API_KEY;
  const provider = gemini ? 'gemini' : groq ? 'groq' : anthropic ? 'anthropic' : null;
  const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!provider) return res.status(503).json({ error: 'AI is not set up yet. Add GEMINI_API_KEY (free) in Vercel → Settings → Environment Variables, then redeploy.' });
  if (!url || !anon) return res.status(503).json({ error: 'The server cannot see the Supabase settings. Check the environment variables in Vercel.' });

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Please sign in again.' });

  // 1. Who is asking?
  let userOk = false;
  try {
    const u = await supa(url, anon, token, '/auth/v1/user');
    userOk = u.ok;
  } catch (e) { /* handled below */ }
  if (!userOk) return res.status(401).json({ error: 'Your session expired. Please sign in again.' });

  // 2. Validate the request
  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const task = TASKS[body.tool];
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (!task) return res.status(400).json({ error: 'Unknown tool.' });
  if (!messages.length || messages.length > MAX_MESSAGES) return res.status(400).json({ error: 'Invalid conversation.' });
  let total = 0;
  const clean = [];
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') return res.status(400).json({ error: 'Invalid message.' });
    total += m.content.length;
    clean.push({ role: m.role, content: m.content.slice(0, 6000) });
  }
  if (total > MAX_CHARS) return res.status(400).json({ error: 'That is too long. Please shorten it.' });
  if (clean[clean.length - 1].role !== 'user' || clean[0].role !== 'user') return res.status(400).json({ error: 'Invalid conversation.' });

  // 3. Daily limit for their plan
  let quota;
  try {
    const q = await supa(url, anon, token, '/rest/v1/rpc/ai_use_quota', { method: 'POST', body: '{}' });
    quota = await q.json();
    if (!q.ok) {
      const missing = /ai_use_quota|does not exist|schema cache/i.test(JSON.stringify(quota));
      return res.status(500).json({ error: missing ? 'AI limits are not set up yet. Run supabase/phase16_ai.sql in the Supabase SQL Editor.' : 'Could not check your AI limit.' });
    }
  } catch (e) {
    return res.status(500).json({ error: 'Could not check your AI limit.' });
  }
  if (!quota.ok) return res.status(429).json({ error: `You have used all ${quota.limit} AI requests for today. They reset at midnight (India time). Upgrade your membership for more.`, used: quota.used, limit: quota.limit });

  const refund = () => supa(url, anon, token, '/rest/v1/rpc/ai_refund_quota', { method: 'POST', body: '{}' }).catch(() => {});

  // 4. Ask the AI
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 50000);
  try {
    const system = `${BASE}\n\nTask: ${task}`;
    const maxTokens = body.tool === 'chat' ? 1000 : 1500;
    let r;
    if (provider === 'gemini') {
      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'x-goog-api-key': gemini, 'content-type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: clean.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: maxTokens * 3, temperature: 0.7 },
        }),
      });
    } else if (provider === 'groq') {
      r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: ctl.signal,
        headers: { Authorization: `Bearer ${groq}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile', max_tokens: maxTokens, messages: [{ role: 'system', content: system }, ...clean] }),
      });
    } else {
      r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'x-api-key': anthropic, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages: clean }),
      });
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      await refund();
      const name = provider === 'gemini' ? 'GEMINI_API_KEY' : provider === 'groq' ? 'GROQ_API_KEY' : 'ANTHROPIC_API_KEY';
      const detail = data && data.error && (data.error.message || (typeof data.error === 'string' ? data.error : ''));
      const msg = r.status === 401 || r.status === 403 || (provider === 'gemini' && r.status === 400 && /api key/i.test(detail || '')) ? `The AI key is not valid. Check ${name} in Vercel.`
        : r.status === 429 || r.status === 529 ? 'The free AI limit is reached for now. Please try again in a minute.'
        : detail || 'The AI service returned an error.';
      return res.status(502).json({ error: msg });
    }
    let text = '';
    if (provider === 'gemini') text = ((data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || []).map((x) => x.text || '').join('\n');
    else if (provider === 'groq') text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    else text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
    text = text.trim();
    if (!text) { await refund(); return res.status(502).json({ error: 'The AI returned an empty answer. Please try again.' }); }
    return res.status(200).json({ text, used: quota.used, limit: quota.limit });
  } catch (e) {
    await refund();
    return res.status(504).json({ error: e && e.name === 'AbortError' ? 'The AI took too long. Please try again with a shorter request.' : 'Could not reach the AI service.' });
  } finally {
    clearTimeout(timer);
  }
}

function safeJson(s) {
  try { return JSON.parse(s); } catch (e) { return {}; }
}