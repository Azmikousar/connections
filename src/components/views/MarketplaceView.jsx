import { useCallback, useEffect, useState } from 'react';
import { Search, ShoppingBag, ArrowLeft, X, Minus, Plus, MessageCircle, Store, SlidersHorizontal, List, ArrowRight, Truck, CheckCircle2, XCircle, CalendarDays, Star, ShoppingCart, Headphones, ChevronRight, BadgeCheck, Package, Banknote, Maximize2 } from 'lucide-react';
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
      const b = await supabase.from('businesses').select('id,name,logo_url,owner_id,city,status,verified').eq('id', data.business_id).maybeSingle();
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
    <div className="pp">
      <button className="jb-back" onClick={onBack}><ArrowLeft size={16} /> Marketplace</button>
      <div className="pp-gal">
        {p.images.length ? <img src={p.images[img] || p.images[0]} alt={p.title} /> : <div className="empty"><ShoppingBag size={40} /></div>}
        {p.images.length > 0 && <span className="pp-count">{img + 1} / {p.images.length}</span>}
      </div>
      {p.images.length > 1 && (
        <div className="pp-thumbs">
          {p.images.map((u, i) => (
            <button key={u} className={i === img ? 'on' : ''} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`}><img src={u} alt="" /></button>
          ))}
        </div>
      )}
      <div className="pp-title"><span><Package size={20} /></span><h1>{p.title}</h1></div>
      <div className="pp-price"><b>{money(p.price)}</b><em><Package size={14} /> {p.kind === 'digital' ? 'Digital' : 'Physical'}</em>{stockText(p) && <small className={out ? 'out' : ''}>{stockText(p)}</small>}</div>
      {p.description && <p className="pp-desc">{p.description}</p>}

      {biz && (
        <button className="pp-seller" onClick={() => onOpenBusiness(biz.id)}>
          <span className="pp-slogo">{biz.logo_url ? <img src={biz.logo_url} alt="" /> : <Store size={20} />}{biz.verified && <i><BadgeCheck size={13} /></i>}</span>
          <span className="pp-stxt"><small>Sold by</small><b>{biz.name}</b></span>
          <ChevronRight size={18} />
        </button>
      )}

      {mine ? (
        <p className="msg info">This is your own product. Manage it from My Business → Products.</p>
      ) : closed ? (
        <p className="msg info">This business is not taking orders right now.</p>
      ) : (
        <>
          {!out && (
            <>
              <div className="pp-qlabel"><Package size={16} /> Quantity</div>
              <div className="pp-qty" aria-label="Quantity">
                <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Less"><Minus size={16} /></button>
                <b>{qty}</b>
                <button type="button" onClick={() => setQty(Math.min(max, qty + 1))} aria-label="More"><Plus size={16} /></button>
              </div>
            </>
          )}
          <button className="pp-order" disabled={out} onClick={() => setOrdering(true)}>
            <ShoppingCart size={18} /> {out ? 'Out of stock' : `Order · ${money(Number(p.price) * qty)}`} {!out && <ChevronRight size={18} />}
          </button>
          <button className="pp-contact" onClick={contact}><MessageCircle size={17} /> Contact seller</button>
        </>
      )}

      <div className="pp-trust">
        <div><Banknote size={22} /><span><b>Pay Seller Directly</b><small>Cash or at pickup</small></span></div>
        <div><Package size={22} /><span><b>Seller Delivery</b><small>Arranged in chat</small></span></div>
        <div><MessageCircle size={22} /><span><b>Chat Support</b><small>Ask the seller</small></span></div>
      </div>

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
const O_GROUP = { new: 'prog', confirmed: 'prog', shipped: 'prog', delivered: 'done', cancelled: 'cancel' };
const O_LABEL = { new: 'Pending', confirmed: 'Confirmed', shipped: 'In Transit', delivered: 'Delivered', cancelled: 'Cancelled' };

function MyOrders({ user, onChat, go }) {
  const [rows, setRows] = useState([]);
  const [biz, setBiz] = useState({});
  const [imgs, setImgs] = useState({});
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);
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
    const pids = [...new Set((data || []).map((r) => r.product_id).filter(Boolean))];
    if (pids.length) {
      const pr = await supabase.from('products').select('id,images').in('id', pids);
      setImgs(Object.fromEntries((pr.data || []).map((x) => [x.id, x.images && x.images[0]])));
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

  const shown = rows.filter((o) => filter === 'all' || O_GROUP[o.status] === filter);
  const FILTERS = [['all', `All Orders (${rows.length})`, ShoppingBag], ['prog', 'In Progress', Truck], ['done', 'Delivered', CheckCircle2], ['cancel', 'Cancelled', XCircle]];

  return (
    <>
      <div className="mk-ochips">
        {FILTERS.map(([k, l, Ic]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}><Ic size={16} /> {l}</button>)}
      </div>
      {err && <p className="msg error">{err}</p>}
      {loading && <p className="d-sub">Loading…</p>}
      {!loading && !err && shown.length === 0 && <div className="d-empty"><ShoppingBag size={22} /><p>{rows.length ? 'No orders here.' : 'You have not ordered anything yet.'}</p></div>}
      <div className="mk-orders">
        {shown.map((o) => {
          const isOpen = open === o.id;
          return (
            <article className="mk-order" key={o.id}>
              <div className="mk-order-top">
                <span className="mk-oimg">{imgs[o.product_id] ? <img src={imgs[o.product_id]} alt="" /> : <ShoppingBag size={28} />}</span>
                <div className="mk-omain">
                  <b>{o.product_title}</b>
                  <strong>{money(o.total)}</strong>
                  <em>Qty: {o.quantity}</em>
                </div>
                <span className={`mk-ost ${O_GROUP[o.status]}`}>{o.status === 'delivered' ? <CheckCircle2 size={15} /> : o.status === 'cancelled' ? <XCircle size={15} /> : <Truck size={15} />} {O_LABEL[o.status]}</span>
              </div>
              <div className="mk-ofoot">
                <span><CalendarDays size={16} /> Order ID: #{String(o.id).slice(0, 6).toUpperCase()}</span>
                <span className="sep"><CalendarDays size={16} /> <i>Ordered on<br />{new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</i></span>
                <button onClick={() => setOpen(isOpen ? null : o.id)}>{o.status === 'shipped' ? 'Track Order' : isOpen ? 'Hide' : 'View Details'} <ArrowRight size={16} /></button>
              </div>
              {isOpen && (
                <div className="mk-odet">
                  <p>Seller: <b>{biz[o.business_id]?.name || 'Seller'}</b> · {STATUS_TEXT[o.status]}</p>
                  {o.delivery_address && <p>Deliver to: {o.delivery_name} · {o.delivery_phone}<br />{o.delivery_address}</p>}
                  <div>
                    <button onClick={() => chat(o)}><MessageCircle size={15} /> Chat with seller</button>
                    {o.status === 'new' && <button onClick={() => cancel(o)}><X size={15} /> Cancel order</button>}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <section className="mk-help">
        <Headphones size={40} />
        <div><b>Need Help?</b><small>Our support team is here for you.</small></div>
        <button onClick={() => go && go('messages')}><MessageCircle size={16} /> Contact Us</button>
      </section>
    </>
  );
}

/* ---------- Main screen ---------- */
export default function MarketplaceView({ user, name, intent, onOpenBusiness, onChat, onToast, go }) {
  const cats = useCategories();
  const [tab, setTab] = useState(intent && intent.tab === 'orders' ? 'orders' : 'shop');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const [allCats, setAllCats] = useState(false);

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

  const EMO = [[/agri|farm/i, '🚜'], [/auto|car|vehicle/i, '🚗'], [/beauty|salon|cosmetic/i, '💄'], [/business|office/i, '💼'], [/creat|art|design/i, '🎨'], [/edu|school|course|learn/i, '🎓'], [/event|wedding/i, '📅'], [/financ|bank|account/i, '📈'], [/health|well|medic|fitness/i, '💜'], [/home|repair|clean/i, '🏠'], [/logist|transport|deliver/i, '🚚'], [/manufact|industr|factory/i, '🏭'], [/profession|consult|legal/i, '💻'], [/retail|shop|store|fashion/i, '🛍️'], [/tech|software|it\b|electronic/i, '🔌'], [/travel|tour|hotel/i, '✈️'], [/food|restaurant|cafe|bake/i, '🍽️']];
  const emoji = (n) => (EMO.find(([re]) => re.test(n)) || [0, '🏷️'])[1];
  const shownCats = allCats ? cats : cats.slice(0, 10);

  return (
    <div className="mk">
      <section className="mk-hero">
        <div>
          {tab === 'orders'
            ? <h1 className="orders"><span className="mk-oico"><ShoppingBag size={28} /></span> My Orders</h1>
            : <h1>Marketplace</h1>}
          <p>{tab === 'orders' ? 'Track and manage your orders' : 'Buy & Sell Products from Businesses on Connections'}</p>
          <i aria-hidden="true" />
        </div>
        <svg viewBox="0 0 150 140" className="mk-art" aria-hidden="true">
          <ellipse cx="78" cy="128" rx="56" ry="7" fill="rgba(124,58,237,0.2)" />
          <path d="M50 46c0-30 54-30 54 0" fill="none" stroke="#5b21b6" strokeWidth="8" strokeLinecap="round" />
          <path d="M30 44h96l6 76a9 9 0 0 1-9 10H33a9 9 0 0 1-9-10z" fill="#7c3aed" />
          <path d="M60 72h40l-6 22H66z" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
          <circle cx="70" cy="104" r="4" fill="#fff" /><circle cx="90" cy="104" r="4" fill="#fff" />
          <rect x="108" y="76" width="30" height="30" rx="8" fill="#ff6b57" transform="rotate(18 123 91)" />
          <text x="123" y="98" textAnchor="middle" fontSize="20" fontWeight="900" fill="#fff" transform="rotate(18 123 91)">%</text>
          <path d="M20 22l-8-8M32 14l-2-12M14 36l-12-4" stroke="#8b5cf6" strokeWidth="5" strokeLinecap="round" />
        </svg>
      </section>

      <div className="mk-seg" role="tablist">
        <button role="tab" aria-selected={tab === 'shop'} className={tab === 'shop' ? 'on' : ''} onClick={() => setTab('shop')}><ShoppingBag size={19} /> Shop</button>
        <button role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}><List size={19} /> My Orders</button>
      </div>

      {tab === 'orders' ? (
        <MyOrders user={user} onChat={onChat} go={go} />
      ) : (
        <>
          <div className="jb-searchrow">
            <label className="jb-search">
              <Search size={20} />
              <input placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <button className={`jb-filter ${cat ? 'on' : ''}`} onClick={() => setCat('')} aria-label="Clear filters"><SlidersHorizontal size={20} /></button>
          </div>

          {cats.length > 0 && (
            <>
              <div className="mk-sec"><h3>Browse Categories</h3><button onClick={() => setAllCats(!allCats)}>{allCats ? 'Show less' : 'View All'} <ArrowRight size={15} /></button></div>
              <div className="mk-cats">
                {shownCats.map((c) => (
                  <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(cat === c.id ? '' : c.id)}>
                    <span>{emoji(c.name)}</span>{c.name}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="mk-sec"><h3><span className="mk-star"><Star size={15} fill="#fff" /></span> Featured Products</h3></div>
          {err && <p className="msg error d-gap">{err}</p>}
          {loading && <p className="d-sub d-gap">Loading…</p>}
          {!loading && !err && rows.length === 0 && (
            <div className="d-empty"><ShoppingBag size={22} /><p>No products found. Sellers can add products from My Business → Products.</p></div>
          )}
          <div className="mk-grid">
            {rows.map((p) => (
              <div key={p.id} className="mk-prod">
                <button className="mk-prod-img" onClick={() => setOpenId(p.id)}>{p.images[0] ? <img src={p.images[0]} alt="" loading="lazy" /> : <ShoppingBag size={28} />}</button>
                <b>{p.title}</b>
                <strong>{money(p.price)}</strong>
                {stockText(p) && <small className={p.stock === 0 ? 'out' : ''}>{stockText(p)}</small>}
                <button className="mk-cart" onClick={() => setOpenId(p.id)}><ShoppingCart size={14} /> Order Now</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
