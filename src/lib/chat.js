import { supabase } from './supabase';

export function chatError(error) {
  const m = (error && error.message) || '';
  if (/does not exist|schema cache|relation/i.test(m))
    return 'Messaging is not set up yet. Run supabase/phase3_messages.sql in the Supabase SQL Editor.';
  return m || 'Something went wrong.';
}

// Finds the chat between a customer and a business, or creates it. Returns the conversation id.
export async function openConversation({ businessId, ownerId, customerId, customerName }) {
  const found = await supabase
    .from('conversations')
    .select('id')
    .eq('business_id', businessId)
    .eq('customer_id', customerId)
    .maybeSingle();
  if (found.error) throw found.error;
  if (found.data) return found.data.id;

  const ins = await supabase
    .from('conversations')
    .insert({ business_id: businessId, owner_id: ownerId, customer_id: customerId, customer_name: customerName || null })
    .select('id')
    .single();
  if (ins.error) throw ins.error;
  return ins.data.id;
}

export function timeLabel(iso) {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
