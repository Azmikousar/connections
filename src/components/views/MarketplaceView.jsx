import { useCallback, useEffect, useState } from 'react';
import { Search, ShoppingBag, ArrowLeft, X, Minus, Plus, MessageCircle, Store } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCategories } from '../../lib/db';
import { openConversation, chatError } from '../../lib/chat';
import { shopError, money } from './ProductsManager.jsx';

const STATUS_TEXT = {
  new: 'Waiting for the seller',
  confirmed: 'Confirmed',
  shipped: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function stockText(p) {
  if (p.kind === 'digital' || p.stock == null) return null;
  if (p.stock === 0) return 'Out of stock';
  return p.stock <= 5 ? `Only ${p.stock} left` : null;
}

/* ---------- Order form ---------- */
function OrderModal({ product, qty, user, name, onClose, onPlaced }) {
  const digital = product.kind === 'digital';
  const [f, setF] = useState({ delivery_name: name || '', delivery_phone: '', delivery_address: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const { error } = await supabase.from('orders').insert({
      product_id: product.id,
      business_id: product.business_id,
      buyer_id: user.id,
      product_title: product.title,
      unit_price: product.price,
      quantity: qty,
      total: Number(product.price) * qty,
      delivery_name: f.delivery_name.trim() || null,
      delivery_phone: f.delivery_phone.trim() || null,
      delivery_address: digital ? null : f.delivery_address.trim() || null,
      note: f.note.trim() || null,
    });
    setBusy(false);
    if (error) setErr(shopError(error));
    else onPlaced();
  };

  return (
    <div className="d-overlay center" onClick={onClose}>
      <form className="d-sheet form" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="d-sheet-head">
          <h3>Place order</h3>
          <button type="button" className="d-icon" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="d-sub">{product.title} × {qty} · <b>{money(Number(product.price) * qty)}</b></p>
        <label className="d-field"><span>Your name *</span>
          <input required value={f.delivery_name} onChange={set('delivery_name')} maxLength={120} /></label>
        <label className="d-field"><span>Phone *</span>
          <input required type="tel" value={f.delivery_phone} onChange={set('delivery_phone')} placeholder="+91…" maxLength={20} /></label>
        {!digital && (
          <label className="d-field"><span>Delivery address *</span>
            <textarea required rows={3} value={f.delivery_address} onChange={set('delivery_address')} maxLength={400} /></label>
        )}
        <label className="d-field"><span>Note to seller</span>
          <textarea rows={2} value={f.note} onChange={set('note')} maxLength={500} /></label>
        <p className="d-note">Payment: {digital ? 'pay the seller directly; they will share access in chat' : 'cash on delivery / pay at pickup'}. Online payment is coming soon.</p>
        {err && <p className="msg error">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Placing…' : `Place order · ${money(Number(product.price) * qty)}`}</button>
      </form>
    </div>
  );
}

/* ---------- Product page ---------- */
function ProductPage({ id, user, name, onBack, onOpenBusiness, onChat, onToast, onOrdered }) {
  const [p, setP] = useState(null);
  const [biz, setBiz] = useState(null);
  const [err, setErr] = useState('');
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
      if (error) return setErr(shopError(error));
      if (!data) return setErr('This product is no longer available.');
      setP(data);
      const b = await supabase.from('businesses').select('id,name,logo_url,owner_id,city,status').eq('id', data.business_id).maybeSingle();
      setBiz(b.data);
    })();
  }, [id]);

  if (err) return <div><button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Back</button><p className="msg error">{err}</p></div>;
  if (!p) return <p className="d-sub">Loading…</p>;

  const mine = biz && biz.owner_id === user.id;
  const out = p.kind === 'physical' && p.stock != null && p.stock === 0;
  const max = p.kind === 'physical' && p.stock != null ? Math.min(50, p.stock) : 50;
  const closed = biz && biz.status !== 'active';

  const contact = async () => {
    try {
      onChat(await openConversation({ businessId: biz.id, ownerId: biz.owner_id, customerId: user.id, customerName: name }));
    } catch (e) {
      onToast(chatError(e));
    }
  };

  return (
    <div className="d-prod">
      <button className="d-link d-backlink" onClick={onBack}><ArrowLeft size={16} /> Marketplace</button>
      <div className="d-prod-gal">
        {p.images.length ? <img className="d-prod-main" src={p.images[img] || p.images[0]} alt={p.title} /> : <div className="d-prod-main empty"><ShoppingBag size={40} /></div>}
        {p.images.length > 1 && (
          <div className="d-prod-thumbs">
            {p.images.map((u, i) => (
              <button key={u} className={i === img ? 'on' : ''} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`}><img src={u} alt="" /></button>
            ))}
          </div>
        )}
      </div>
      <h2 className="d-title">{p.title}</h2>
      <p className="d-price">{money(p.price)} <span className="d-kind">{p.kind === 'digital' ? 'Digital' : 'Physical'}</span></p>
      {stockText(p) && <p className={`d-stock ${out ? 'out' : ''}`}>{stockText(p)}</p>}
      {p.description && <p className="d-prod-desc">{p.description}</p>}

      {biz && (
        <button className="d-seller" onClick={() => onOpenBusiness(biz.id)}>
          <span className="d-card-ico">{biz.logo_url ? <img src={biz.logo_url} alt="" /> : <Store size={20} />}</span>
          <span><small>Sold by</small><b>{biz.name}</b></span>
        </button>
      )}

      {mine ? (
        <p className="msg info">This is your own product. Manage it from My Business → Products.</p>
      ) : closed ? (
        <p className="msg info">This business is not taking orders right now.</p>
      ) : (
        <div className="d-buy">
          {!out && (
            <div className="d-qty" aria-label="Quantity">
              <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Less"><Minus size={16} /></button>
              <b>{qty}</b>
              <button type="button" onClick={() => setQty(Math.min(max, qty + 1))} aria-label="More"><Plus size={16} /></button>
            </div>
          )}
          <button className="btn btn-primary" disabled={out} onClick={() => setOrdering(true)}>
            {out ? 'Out of stock' : `Order · ${money(Number(p.price) * qty)}`}
          </button>
          <button className="btn btn-outline" onClick={contact}><MessageCircle size={17} /> Contact seller</button>
        </div>
      )}
      <p className="d-note">Pay the seller directly: cash on delivery or at pickup. Online payment is coming soon.</p>

      {ordering && (
        <OrderModal
          product={p}
          qty={qty}
          user={user}
          name={name}
          onClose={() => setOrdering(false)}
          onPlaced={() => { setOrdering(false); onToast('Order placed'); onOrdered(); }}
        />
      )}
    </div>
  );
}

/* ---------- My orders ---------- */
function MyOrders({ user, onChat }) {
  const [rows, setRows] = useState([]);
  const [biz, setBiz] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('orders').select('*').eq('buyer_id', user.id).order('created_at', { ascending: false });
    setLoading(false);
    if (error) return setErr(shopError(error));
    setErr('');
    setRows(data || []);
    const ids = [...new Set((data || []).map((r) => r.business_id))];
    if (ids.length) {
      const b = await supabase.from('businesses').select('id,name,owner_id').in('id', ids);
      setBiz(Object.fromEntries((b.data || []).map((x) => [x.id, x])));
    }
  }, [user.id]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('my-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `buyer_id=eq.${user.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load, user.id]);

  const cancel = async (o) => {
    if (!window.confirm('Cancel this order?')) return;
    const { error } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', o.id);
    if (error) setErr(shopError(error));
    else load();
  };

  const chat = async (o) => {
    const b = biz[o.business_id];
    if (!b) return;
    try {
      onChat(await openConversation({ businessId: b.id, ownerId: b.owner_id, customerId: user.id }));
    } catch (e) {
      setErr(chatError(e));
    }
  };

  return (
    <div className="d-list">
      {err && <p className="msg error">{err}</p>}
      {loading && <p className="d-sub">Loading…</p>}
      {!loading && !err && rows.length === 0 && <div className="d-empty"><ShoppingBag size={22} /><p>You have not ordered anything yet.</p></div>}
      {rows.map((o) => (
        <div className="d-card col" key={o.id}>
          <div className="d-card-main">
            <b>{o.product_title} × {o.quantity} <span className={`d-status o-${o.status}`}>{STATUS_TEXT[o.status]}</span></b>
            <small>{money(o.total)} · {biz[o.business_id]?.name || 'Seller'} · {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
          </div>
          <div className="d-card-actions wrap">
            <button className="btn btn-outline d-small" onClick={() => chat(o)}>Chat with seller</button>
            {o.status === 'new' && <button className="btn btn-outline d-small" onClick={() => cancel(o)}>Cancel order</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Main screen ---------- */
export default function MarketplaceView({ user, name, intent, onOpenBusiness, onChat, onToast }) {
  const cats = useCategories();
  const [tab, setTab] = useState(intent && intent.tab === 'orders' ? 'orders' : 'shop');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if (tab !== 'shop') return undefined;
    setLoading(true);
    const t = setTimeout(async () => {
      let query = supabase.from('products').select('id,title,price,kind,stock,images,business_id,created_at').eq('active', true).order('created_at', { ascending: false }).limit(60);
      if (cat) query = query.eq('category_id', cat);
      const term = q.trim().replace(/[%,()]/g, ' ');
      if (term) query = query.ilike('title', `%${term}%`);
      const { data, error } = await query;
      setLoading(false);
      if (error) setErr(shopError(error));
      else { setErr(''); setRows(data || []); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, cat, tab]);

  if (openId)
    return (
      <ProductPage
        id={openId}
        user={user}
        name={name}
        onBack={() => setOpenId(null)}
        onOpenBusiness={onOpenBusiness}
        onChat={onChat}
        onToast={onToast}
        onOrdered={() => { setOpenId(null); setTab('orders'); }}
      />
    );

  return (
    <div>
      <h2 className="d-title">Marketplace</h2>
      <p className="d-sub">Buy products from businesses on Connections.</p>

      <div className="d-tabsbar" role="tablist">
        {[['shop', 'Shop'], ['orders', 'My orders']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`d-tabbtn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'orders' ? (
        <MyOrders user={user} onChat={onChat} />
      ) : (
        <>
          <label className="d-search">
            <Search size={18} />
            <input placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="d-chips">
            {cats.map((c) => (
              <button key={c.id} className={`d-chip ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(cat === c.id ? '' : c.id)}>{c.name}</button>
            ))}
          </div>
          {err && <p className="msg error d-gap">{err}</p>}
          {loading && <p className="d-sub d-gap">Loading…</p>}
          {!loading && !err && rows.length === 0 && (
            <div className="d-empty"><ShoppingBag size={22} /><p>No products found. Sellers can add products from My Business → Products.</p></div>
          )}
          <div className="d-pgrid">
            {rows.map((p) => (
              <button key={p.id} className="d-shopcard" onClick={() => setOpenId(p.id)}>
                <span className="d-shopcard-img">{p.images[0] ? <img src={p.images[0]} alt="" loading="lazy" /> : <ShoppingBag size={28} />}</span>
                <b>{p.title}</b>
                <span className="d-shopcard-price">{money(p.price)}</span>
                {stockText(p) && <small className={p.stock === 0 ? 'out' : ''}>{stockText(p)}</small>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
