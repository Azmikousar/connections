import { useCallback, useEffect, useState } from 'react';
import { ShoppingBag, CalendarDays, User, Phone, FileText, MessageCircle, ChevronRight, Package, CheckCircle2 } from 'lucide-react';
import MbHero from './MbHero.jsx';
import { supabase } from '../../lib/supabase';
import { openConversation, chatError } from '../../lib/chat';
import { shopError, money } from './ProductsManager.jsx';

export const NEXT = {
  new: [['confirmed', 'Confirm'], ['cancelled', 'Cancel']],
  confirmed: [['shipped', 'Mark shipped'], ['cancelled', 'Cancel']],
  shipped: [['delivered', 'Mark delivered']],
};

const O_LABEL = { new: 'New', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

export default function OrdersManager({ business, onBack, onChat, go }) {
  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState({});
  const [imgs, setImgs] = useState({});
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
    const pids = [...new Set((data || []).map((r) => r.product_id).filter(Boolean))];
    if (pids.length) {
      const pr = await supabase.from('products').select('id,images').in('id', pids);
      setImgs(Object.fromEntries((pr.data || []).map((x) => [x.id, x.images && x.images[0]])));
    }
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
    <div className="mb-sub od">
      <MbHero art="prod" title="Orders" text={`Orders placed with ${business.name}. Payment is collected directly from the customer.`} onBack={onBack} />
      {err && <p className="msg error">{err}</p>}
      <div className="mb-items">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && (
          <div className="d-empty"><ShoppingBag size={22} /><p>No orders yet.</p></div>
        )}
        {rows.map((o) => (
          <article className="od-card" key={o.id}>
            <div className="od-top">
              <span className="od-img">{imgs[o.product_id] ? <img src={imgs[o.product_id]} alt="" /> : <Package size={26} />}</span>
              <div className="od-main">
                <b>{o.product_title} × {o.quantity} <span className={`od-st ${o.status}`}>{o.status === 'delivered' && <CheckCircle2 size={12} />} {O_LABEL[o.status] || o.status}</span></b>
                <p><strong>{money(o.total)}</strong> · {people[o.buyer_id] || 'Customer'}</p>
                <small><CalendarDays size={13} /> {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at {new Date(o.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small>
              </div>
            </div>
            {(o.delivery_name || o.delivery_phone) && (
              <div className="od-who">
                {o.delivery_name && <span><User size={15} /> {o.delivery_name}</span>}
                {o.delivery_phone && <a href={`tel:${o.delivery_phone.replace(/[^+\d]/g, '')}`}><Phone size={15} /> {o.delivery_phone}</a>}
              </div>
            )}
            {o.delivery_address && <p className="od-addr">{o.delivery_address}</p>}
            {o.note && <p className="od-note"><FileText size={15} /> Note: {o.note}</p>}
            <button className="od-chat" onClick={() => chat(o)}><MessageCircle size={17} /> Chat <span><ChevronRight size={16} /></span></button>
            {(NEXT[o.status] || []).length > 0 && (
              <div className="od-acts">
                {(NEXT[o.status] || []).map(([st, label]) => (
                  <button key={st} className={st === 'cancelled' ? '' : 'solid'} onClick={() => setStatus(o, st)}>{label}</button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
      <section className="od-help">
        <Package size={34} />
        <div><b>Need help with your order?</b><small>Contact us for any assistance.</small></div>
        <button onClick={() => go && go('messages')}>Contact Support</button>
      </section>
    </div>
  );
}
