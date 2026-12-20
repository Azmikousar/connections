import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, X, Plus, UserRound, ImagePlus } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadImage } from '../../lib/upload';
import { money } from '../../lib/util';
import { fail, SLOT_TEXT, dayText, STATUS_TEXT } from '../../lib/cs';

const monthName = () => new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/* small "change image" button that uploads straight away */
export function ImgBtn({ userId, kind, url, onUrl, onError }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try { onUrl(await uploadImage(userId, kind, f, 1024)); } catch (x) { onError(x.message); }
    setBusy(false);
  };
  return (
    <label className="cs-imgbtn">
      {url ? <img src={url} alt="" /> : <ImagePlus size={20} />}
      <small>{busy ? 'Uploading…' : url ? 'Change' : 'Add image'}</small>
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
    </label>
  );
}

/* ---------- Catalogue ---------- */
export function SvcRow({ s, userId, reload, onError, onToast, onSaved }) {
  const [f, setF] = useState({ price: s.price ?? '', duration_min: s.duration_min ?? '', description: s.description || '', popular: s.popular, active: s.active, image_url: s.image_url || null });
  const [busy, setBusy] = useState(false);
  const dirty = String(f.price) !== String(s.price ?? '') || String(f.duration_min) !== String(s.duration_min ?? '') || f.description !== (s.description || '') || f.popular !== s.popular || f.active !== s.active || f.image_url !== (s.image_url || null);
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.from('cs_services').update({
      price: f.price === '' ? null : Number(f.price), duration_min: f.duration_min === '' ? null : Number(f.duration_min),
      description: f.description.trim() || null, popular: f.popular, active: f.active, image_url: f.image_url,
    }).eq('id', s.id);
    setBusy(false);
    if (error) onError(fail(error)); else { onToast('Saved'); reload(); if (onSaved) onSaved(); }
  };
  return (
    <div className="cs-svcrow">
      <div className="cs-svc-h"><ImgBtn userId={userId} kind="cs" url={f.image_url} onUrl={(u) => setF({ ...f, image_url: u })} onError={onError} /><b>{s.name}</b></div>
      <div className="hs-two">
        <label className="d-field"><span>Price (₹)</span><input type="number" min="1" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="not set" /></label>
        <label className="d-field"><span>Minutes</span><input type="number" min="5" value={f.duration_min} onChange={(e) => setF({ ...f, duration_min: e.target.value })} /></label>
      </div>
      <label className="d-field"><span>Description</span><textarea rows={2} maxLength={600} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <div className="cs-svc-f">
        <label className="check"><input type="checkbox" checked={f.popular} onChange={(e) => setF({ ...f, popular: e.target.checked })} /> <span>Popular</span></label>
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> <span>Visible</span></label>
        <button className="hs-acts-solid" disabled={!dirty || busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </div>
  );
}

function Catalogue({ user, cats, svcs, settings, reload, onToast }) {
  const [err, setErr] = useState('');
  const [catId, setCatId] = useState('');
  const [nn, setNn] = useState('');
  const [ban, setBan] = useState({ banner_title: settings.banner_title || '', banner_sub: settings.banner_sub || '', banner_image: settings.banner_image || '' });

  const saveCat = async (c, patch) => {
    const { error } = await supabase.from('cs_categories').update(patch).eq('id', c.id);
    if (error) setErr(fail(error)); else reload();
  };
  const addSvc = async (e) => {
    e.preventDefault();
    if (!catId) return;
    const { error } = await supabase.from('cs_services').insert({ category_id: catId, name: nn.trim(), sort: 99 });
    if (error) return setErr(fail(error));
    setNn('');
    onToast('Service added');
    reload();
  };
  const saveBanner = async () => {
    const rows = Object.entries(ban).map(([key, value]) => ({ key, value: value || null }));
    const { error } = await supabase.from('cs_settings').upsert(rows);
    if (error) setErr(fail(error)); else { onToast('Banner saved'); reload(); }
  };

  return (
    <div className="hs-page">
      {err && <p className="msg error">{err}</p>}
      <h3 className="hs-h3">Home banner</h3>
      <div className="hs-form">
        <ImgBtn userId={user.id} kind="cs" url={ban.banner_image || null} onUrl={(u) => setBan({ ...ban, banner_image: u })} onError={setErr} />
        <label className="d-field"><span>Title</span><input value={ban.banner_title} onChange={(e) => setBan({ ...ban, banner_title: e.target.value })} maxLength={80} placeholder="Beauty & home services at your doorstep" /></label>
        <label className="d-field"><span>Subtitle</span><input value={ban.banner_sub} onChange={(e) => setBan({ ...ban, banner_sub: e.target.value })} maxLength={120} /></label>
        <button className="btn btn-primary" onClick={saveBanner}>Save banner</button>
      </div>

      <h3 className="hs-h3">Add a service</h3>
      <form className="hs-form" onSubmit={addSvc}>
        <label className="d-field"><span>Category</span><select value={catId} onChange={(e) => setCatId(e.target.value)} required><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="d-field"><span>Service name</span><input value={nn} onChange={(e) => setNn(e.target.value)} required maxLength={80} /></label>
        <button className="btn btn-primary"><Plus size={16} /> Add</button>
      </form>

      {cats.map((c) => (
        <section className="cs-catbox" key={c.id}>
          <div className="cs-cat-h">
            <ImgBtn userId={user.id} kind="cs" url={c.image_url} onUrl={(u) => saveCat(c, { image_url: u })} onError={setErr} />
            <div><b>{c.name}</b><label className="check"><input type="checkbox" checked={c.active} onChange={(e) => saveCat(c, { active: e.target.checked })} /> <span>Visible</span></label></div>
          </div>
          {svcs.filter((s) => s.category_id === c.id).map((s) => <SvcRow key={s.id} s={s} userId={user.id} reload={reload} onError={setErr} onToast={onToast} />)}
        </section>
      ))}
    </div>
  );
}

/* ---------- Applications / Team / Bookings ---------- */
export default function CsManage({ user, cats, svcs, settings, reload, onToast }) {
  const [sub, setSub] = useState('apps');
  const [pros, setPros] = useState([]);
  const [books, setBooks] = useState([]);
  const [pays, setPays] = useState([]);
  const [err, setErr] = useState('');
  const [payFor, setPayFor] = useState(null);
  const [pf, setPf] = useState({ amount: '', period: monthName(), note: '' });

  const load = useCallback(async () => {
    const [p, b, y] = await Promise.all([
      supabase.from('cs_pros').select('*').order('created_at', { ascending: false }),
      supabase.from('cs_bookings').select('*').order('created_at', { ascending: false }).limit(300),
      supabase.from('cs_payouts').select('*').order('paid_on', { ascending: false }).limit(500),
    ]);
    const bad = [p, b, y].find((x) => x.error);
    if (bad) return setErr(fail(bad.error));
    setErr('');
    setPros(p.data || []);
    setBooks(b.data || []);
    setPays(y.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const catName = (id) => cats.find((c) => c.id === id)?.name;
  const stat = useMemo(() => {
    const m = {};
    pros.forEach((p) => { m[p.id] = { jobs: 0, collected: 0, paid: 0 }; });
    books.filter((b) => b.status === 'completed' && m[b.pro_id]).forEach((b) => { m[b.pro_id].jobs += 1; m[b.pro_id].collected += Number(b.price); });
    pays.forEach((x) => { if (m[x.pro_id]) m[x.pro_id].paid += Number(x.amount); });
    return m;
  }, [pros, books, pays]);

  const review = async (p, status) => {
    let salary = p.monthly_salary;
    if (status === 'approved' && salary == null) {
      const v = window.prompt('Monthly salary in ₹ (you can change it later)', '');
      if (v === null) return;
      salary = v.trim() === '' ? null : Number(v);
      if (salary != null && !(salary >= 0)) return setErr('Enter a valid salary.');
    }
    const { error } = await supabase.from('cs_pros').update({ status, monthly_salary: salary }).eq('id', p.id);
    if (error) setErr(fail(error)); else { onToast(`Marked ${status}`); load(); }
  };
  const editSalary = async (p) => {
    const v = window.prompt('Monthly salary in ₹', p.monthly_salary ?? '');
    if (v === null) return;
    const n = Number(v);
    if (!(n >= 0)) return setErr('Enter a valid salary.');
    const { error } = await supabase.from('cs_pros').update({ monthly_salary: n }).eq('id', p.id);
    if (error) setErr(fail(error)); else load();
  };
  const pay = async (e, p) => {
    e.preventDefault();
    const { error } = await supabase.from('cs_payouts').insert({ pro_id: p.id, amount: Number(pf.amount), period: pf.period.trim(), note: pf.note.trim() || null });
    if (error) return setErr(fail(error));
    onToast('Salary payment recorded');
    setPayFor(null);
    setPf({ amount: '', period: monthName(), note: '' });
    load();
  };
  const assign = async (b, proId) => {
    if (!proId) return;
    const { error } = await supabase.rpc('cs_assign', { p_id: b.id, p_pro: proId });
    if (error) setErr(fail(error)); else { onToast('Assigned'); load(); }
  };
  const cancel = async (b) => {
    if (!window.confirm('Cancel this booking?')) return;
    const { error } = await supabase.rpc('cs_cancel', { p_id: b.id });
    if (error) setErr(fail(error)); else load();
  };

  const pending = pros.filter((p) => p.status === 'pending');
  const team = pros.filter((p) => ['approved', 'suspended'].includes(p.status));
  const approved = pros.filter((p) => p.status === 'approved');

  return (
    <div className="hs-page">
      {err && <p className="msg error">{err}</p>}
      <div className="cs-sub four">
        {[['apps', `Applications${pending.length ? ` (${pending.length})` : ''}`], ['team', 'Team'], ['books', 'Bookings'], ['cat', 'Catalogue']].map(([id, l]) => <button key={id} className={sub === id ? 'on' : ''} onClick={() => setSub(id)}>{l}</button>)}
      </div>

      {sub === 'apps' && (
        <div className="hs-list">
          {pending.length === 0 && <div className="d-empty"><UserRound size={22} /><p>No applications waiting.</p></div>}
          {pending.map((p) => (
            <article className="hs-bk" key={p.id}>
              <div className="hs-bk-top"><b>{p.full_name}</b><small>{p.experience_years} yr exp.</small></div>
              <p>{p.phone} · {p.city}</p>
              <p>{(p.category_ids || []).map(catName).filter(Boolean).join(', ')}</p>
              {p.about && <p className="hs-note">“{p.about}”</p>}
              <div className="hs-bk-foot"><span /><span className="hs-acts"><button className="solid" onClick={() => review(p, 'approved')}><Check size={14} /> Approve</button><button onClick={() => review(p, 'rejected')}><X size={14} /> Reject</button></span></div>
            </article>
          ))}
        </div>
      )}

      {sub === 'team' && (
        <div className="hs-list">
          {team.length === 0 && <div className="d-empty"><UserRound size={22} /><p>No team members yet. Approve an application first.</p></div>}
          {team.map((p) => {
            const st = stat[p.id] || { jobs: 0, collected: 0, paid: 0 };
            return (
              <article className="hs-bk" key={p.id}>
                <div className="hs-bk-top"><b>{p.full_name}</b><span className={`hs-st ${p.status === 'approved' ? 's-accepted' : 's-cancelled'}`}>{p.status}</span></div>
                <p>{p.phone} · {p.city}</p>
                <p>{(p.category_ids || []).map(catName).filter(Boolean).join(', ')}</p>
                <div className="cs-earn small">
                  <div><small>Salary / month</small><b>{p.monthly_salary != null ? money(p.monthly_salary) : 'Not set'}</b></div>
                  <div><small>Salary paid</small><b>{money(st.paid)}</b></div>
                  <div><small>Jobs done</small><b>{st.jobs}</b></div>
                  <div><small>Collected from customers</small><b>{money(st.collected)}</b></div>
                </div>
                <div className="hs-acts left">
                  <button className="solid" onClick={() => { setPayFor(payFor === p.id ? null : p.id); setPf({ amount: p.monthly_salary ?? '', period: monthName(), note: '' }); }}>Record salary</button>
                  <button onClick={() => editSalary(p)}>Edit salary</button>
                  <button onClick={() => review(p, p.status === 'approved' ? 'suspended' : 'approved')}>{p.status === 'approved' ? 'Suspend' : 'Reactivate'}</button>
                </div>
                {payFor === p.id && (
                  <form className="cs-paybox form" onSubmit={(e) => pay(e, p)}>
                    <div className="hs-two">
                      <label className="d-field"><span>Amount (₹)</span><input type="number" min="1" value={pf.amount} onChange={(e) => setPf({ ...pf, amount: e.target.value })} required /></label>
                      <label className="d-field"><span>For</span><input value={pf.period} onChange={(e) => setPf({ ...pf, period: e.target.value })} required /></label>
                    </div>
                    <label className="d-field"><span>Note (optional)</span><input value={pf.note} onChange={(e) => setPf({ ...pf, note: e.target.value })} placeholder="e.g. paid by bank transfer" /></label>
                    <button className="btn btn-primary">Save payment record</button>
                    <small>This only records a payment you have already made. Connections does not move money.</small>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}

      {sub === 'books' && (
        <div className="hs-list">
          {books.length === 0 && <div className="d-empty"><UserRound size={22} /><p>No bookings yet.</p></div>}
          {books.map((b) => (
            <article className="hs-bk" key={b.id}>
              <div className="hs-bk-top"><b>{b.service_name}</b><span className={`hs-st s-${b.status === 'assigned' ? 'accepted' : b.status === 'requested' ? '' : b.status}`}>{STATUS_TEXT[b.status]}</span></div>
              <p>{b.customer_name} · {b.customer_phone}</p>
              <p>{dayText(b.scheduled_date)} · {SLOT_TEXT[b.slot]} · {b.address}, {b.city}</p>
              {b.pro_name && <p>Professional: {b.pro_name}</p>}
              <div className="hs-bk-foot">
                <b>{money(b.price)}</b>
                {['requested', 'assigned'].includes(b.status) && (
                  <span className="hs-acts">
                    <select defaultValue="" onChange={(e) => assign(b, e.target.value)} aria-label="Assign">
                      <option value="">{b.pro_id ? 'Reassign…' : 'Assign…'}</option>
                      {approved.filter((p) => (p.category_ids || []).includes(b.category_id)).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                    </select>
                    <button onClick={() => cancel(b)}>Cancel</button>
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {sub === 'cat' && <Catalogue user={user} cats={cats} svcs={svcs} settings={settings} reload={reload} onToast={onToast} />}
    </div>
  );
}
