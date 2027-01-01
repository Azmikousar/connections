import { supabase } from './supabase';

// Calls the server function (the AI key never reaches the browser)
export async function callAi(tool, messages) {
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
    throw new Error((body && body.error) || (res.status === 404 ? 'The AI service is not deployed yet. Add the api/ai.js file on GitHub and redeploy.' : 'The AI request failed.'));
  }
  return body;
}