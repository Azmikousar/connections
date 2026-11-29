import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { openConversation, chatError } from '../../lib/chat';
import { shopError, money } from './ProductsManager.jsx';

export const NEXT = {
  new: [['confirmed', 'Confirm'], ['cancelled', 'Cancel']],
  confirmed: [['shipped', 'Mark shipped'], ['cancelled', 'Cancel']],
  shipped: [['delivered', 'Mark delivered']],
};

export default function OrdersManager({ business, onBack, onChat }) {
  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) return setErr(shopError(error));
    setErr('');
    setRows(data || []);
    const ids = [...new Set((data || []).map((r) => r.buyer_id))];
    if (ids.length) {
      const p = await supabase.from('profiles').select('id,full_name').in('id', ids);
      setPeople(Object.fromEntries((p.data || []).map((x) => [x.id, x.full_name])));
    }
  }, [business.id]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`orders-${business.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `business_id=eq.${business.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load, business.id]);

  const setStatus = async (o, status) => {
    if (status === 'cancelled' && !window.confirm('Cancel this order? The stock will be put back.')) return;
    const { error } = await supabase.from('orders').update({ status }).eq('id', o.id);
    if (error) setErr(shopError(error));
    else load();
  };

  const chat = async (o) => {
    try {
      const cid = await openConversation({ businessId: business.id, ownerId: business.owner_id, customerId: o.buyer_id, customerName: people[o.buyer_id] });
      onChat(cid);
    } catch (e) {
      setErr(chatError(e));
    }
  };

  return (
    <div>
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> My businesses</button>
      <h2 className="d-title">Orders</h2>
      <p className="d-sub">Orders placed with {business.name}. Payment is collected directly from the customer.</p>
      {err && <p className="msg error">{err}</p>}
      <div className="d-list">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && (
          <div className="d-empty"><ShoppingBag size={22} /><p>No orders yet.</p></div>
        )}
        {rows.map((o) => (
          <div className="d-card col" key={o.id}>
            <div className="d-card-main">
              <b>{o.product_title} × {o.quantity} <span className={`d-status o-${o.status}`}>{o.status}</span></b>
              <small>
                {money(o.total)} · {people[o.buyer_id] || 'Customer'} · {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </small>
              {(o.delivery_name || o.delivery_phone || o.delivery_address) && (
                <p>
                  {o.delivery_name}{o.delivery_phone && <> · <a className="d-link" href={`tel:${o.delivery_phone.replace(/[^+\d]/g, '')}`}>{o.delivery_phone}</a></>}
                  {o.delivery_address && <><br />{o.delivery_address}</>}
                </p>
              )}
              {o.note && <small>Note: {o.note}</small>}
            </div>
            <div className="d-card-actions wrap">
              <button className="btn btn-outline d-small" onClick={() => chat(o)}>Chat</button>
              {(NEXT[o.status] || []).map(([s, label]) => (
                <button key={s} className={`btn d-small ${s === 'cancelled' ? 'btn-outline' : 'btn-primary'}`} onClick={() => setStatus(o, s)}>{label}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
