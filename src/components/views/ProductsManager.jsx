import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Pencil, X, ShoppingBag, ImagePlus, Eye, EyeOff, Share2, BarChart3, MoreHorizontal } from 'lucide-react';
import MbHero, { shareBusiness } from './MbHero.jsx';
import { supabase } from '../../lib/supabase';
import { uploadImage } from '../../lib/upload';

export function shopError(error) {
  const m = (error && error.message) || '';
  if (/does not exist|schema cache|relation/i.test(m))
    return 'The marketplace is not set up yet. Run supabase/phase7_marketplace.sql in the Supabase SQL Editor.';
  return m || 'Something went wrong.';
}

export const money = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// items: [{ url } | { file }]  (max 4)
function ImageGrid({ items, onChange }) {
  const add = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    onChange([...items, ...files.map((file) => ({ file, preview: URL.createObjectURL(file) }))].slice(0, 4));
  };
  return (
    <div className="d-field">
      <span>Photos (up to 4)</span>
      <div className="d-pimgs">
        {items.map((it, i) => (
          <div className="d-pimg" key={i}>
            <img src={it.url || it.preview} alt="" />
            <button type="button" aria-label="Remove photo" onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={14} /></button>
          </div>
        ))}
        {items.length < 4 && (
          <label className="d-pimg add">
            <ImagePlus size={22} />
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={add} />
          </label>
        )}
      </div>
    </div>
  );
}

function ProductForm({ business, cats, userId, initial, onDone, onCancel }) {
  const [f, setF] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    category_id: initial?.category_id || business.category_id || '',
    kind: initial?.kind || 'physical',
    price: initial ? String(initial.price) : '',
    stock: initial && initial.stock != null ? String(initial.stock) : '',
    active: initial ? initial.active : true,
  });
  const [imgs, setImgs] = useState((initial?.images || []).map((url) => ({ url })));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const urls = [];
      for (const it of imgs) urls.push(it.url || (await uploadImage(userId, 'product', it.file, 1280)));
      const row = {
        title: f.title.trim(),
        description: f.description.trim() || null,
        category_id: f.category_id || null,
        kind: f.kind,
        price: Number(f.price),
        stock: f.stock === '' || f.kind === 'digital' ? null : Math.max(0, Math.floor(Number(f.stock))),
        images: urls,
        active: f.active,
      };
      const { error } = initial
        ? await supabase.from('products').update(row).eq('id', initial.id)
        : await supabase.from('products').insert({ ...row, business_id: business.id });
      if (error) throw error;
      onDone();
    } catch (ex) {
      setErr(shopError(ex));
      setBusy(false);
    }
  };

  return (
    <form className="d-pform" onSubmit={submit}>
      <div className="d-form-head">
        <h3>{initial ? 'Edit product' : 'New product'}</h3>
        <button type="button" className="d-icon" onClick={onCancel} aria-label="Close"><X size={18} /></button>
      </div>
      <ImageGrid items={imgs} onChange={setImgs} />
      <label className="d-field"><span>Product name *</span>
        <input value={f.title} onChange={set('title')} required minLength={2} maxLength={120} placeholder="e.g. Chocolate truffle cake" /></label>
      <label className="d-field"><span>Description</span>
        <textarea rows={3} value={f.description} onChange={set('description')} maxLength={2000} /></label>
      <label className="d-field"><span>Category</span>
        <select value={f.category_id} onChange={set('category_id')}>
          <option value="">Select a category</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
      <div className="d-two">
        <label className="d-field"><span>Type</span>
          <select value={f.kind} onChange={set('kind')}>
            <option value="physical">Physical product</option>
            <option value="digital">Digital product</option>
          </select></label>
        <label className="d-field"><span>Price (₹) *</span>
          <input type="number" min="0" step="0.01" required value={f.price} onChange={set('price')} placeholder="0" /></label>
      </div>
      {f.kind === 'physical' && (
        <label className="d-field"><span>Stock (leave empty for unlimited)</span>
          <input type="number" min="0" step="1" value={f.stock} onChange={set('stock')} placeholder="Unlimited" /></label>
      )}
      <label className="d-check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Visible in the marketplace</label>
      {err && <p className="msg error">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Add product'}</button>
    </form>
  );
}

export default function ProductsManager({ business, cats, userId, onBack, onOrders }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [form, setForm] = useState(null); // null | 'new' | product
  const [menu, setMenu] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) setErr(shopError(error));
    else { setErr(''); setRows(data || []); }
  }, [business.id]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (p) => {
    await supabase.from('products').update({ active: !p.active }).eq('id', p.id);
    load();
  };
  const remove = async (p) => {
    setMenu(null);
    if (!window.confirm(`Delete "${p.title}"?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) setErr(shopError(error));
    else load();
  };

  if (form)
    return (
      <ProductForm
        business={business}
        cats={cats}
        userId={userId}
        initial={form === 'new' ? null : form}
        onCancel={() => setForm(null)}
        onDone={() => { setForm(null); load(); }}
      />
    );

  return (
    <div className="mb-sub">
      <MbHero art="prod" title="Enquiry Products" text="Showcase and sell your digital or physical products." onBack={onBack} />
      {err && <p className="msg error">{err}</p>}
      <button className="mb-create" onClick={() => setForm('new')}><Plus size={20} /> Add Product</button>

      <div className="mb-items">
        {loading && <p className="d-sub">Loading…</p>}
        {!loading && !err && rows.length === 0 && (
          <div className="d-empty"><ShoppingBag size={22} /><p>No products yet. Add your first one.</p></div>
        )}
        {rows.map((p) => (
          <article className={`mb-item prod ${p.active ? '' : 'off'}`} key={p.id}>
            <div className="mb-item-top">
              <span className="mb-pimg">{p.images && p.images[0] ? <img src={p.images[0]} alt="" /> : <ShoppingBag size={28} />}</span>
              <div className="mb-item-main">
                <b>{p.title}</b>
                {p.description && <p>{p.description}</p>}
                <strong className="mb-price">{money(p.price)}</strong>
                <small>{p.kind === 'digital' ? 'Digital' : p.stock == null ? 'Unlimited stock' : p.stock === 0 ? 'Out of stock' : `${p.stock} in stock`}</small>
              </div>
              <div className="mb-item-side">
                <button className="mb-vis" onClick={() => toggle(p)}>{p.active ? <Eye size={13} /> : <EyeOff size={13} />} {p.active ? 'Visible' : 'Hidden'}</button>
                <div className="mb-more">
                  <button onClick={() => setMenu(menu === p.id ? null : p.id)} aria-label="More"><MoreHorizontal size={18} /></button>
                  {menu === p.id && <div className="mb-menu"><button className="del" onClick={() => remove(p)}><Trash2 size={14} /> Delete</button></div>}
                </div>
              </div>
            </div>
            <div className="mb-item-acts">
              <button onClick={() => setForm(p)}><Pencil size={14} /> Edit</button>
              <button onClick={() => shareBusiness(business, (m) => setErr(m))}><Share2 size={14} /> Share</button>
              <button onClick={() => onOrders && onOrders()}><BarChart3 size={14} /> View Sales</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
