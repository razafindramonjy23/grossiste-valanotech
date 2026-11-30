'use client';
import { useState } from 'react';
import { useDb } from '@/lib/useDb';
import { LISTS } from '@/lib/settings';
import { fmt, num, stockBreakdown, stockLevel } from '@/lib/calc';
import { EmptyState, Field, Loading, Msg, PageHead, SearchInput, StockBadge } from '@/components/ui';
import { Pencil, Plus, Save, X, Package, SearchX, Eye, EyeOff } from 'lucide-react';

const OTHER = '__other__';

const EMPTY = {
  ref: '', name: '', category: '', description: '', unit: 'pièce', purchasePrice: '', stockMin: '', minQty: 1, step: 1,
  initialStock: '', active: true,
  packagings: [
    { name: 'Pièce', coef: 1, price: '' },
    { name: 'Carton', coef: 10, price: '' },
  ],
};

export default function Produits() {
  const { db, act } = useDb();
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [otherUnit, setOtherUnit] = useState(false);

  if (!db) return <Loading />;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  // Unités gérées dans Paramètres + celles déjà utilisées par les produits existants
  const unitOptions = [...new Set([...LISTS.units.get(db), ...db.products.map((p) => p.unit).filter(Boolean)])];
  const setPack = (i, k, v) => setForm((f) => ({ ...f, packagings: f.packagings.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));

  const save = async () => {
    try {
      await act('saveProduct', form);
      setMsg({ ok: true, text: form.id ? `« ${form.name} » a été modifié.` : `« ${form.name} » a été ajouté au catalogue.` });
      setForm(null);
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
  };

  const toggle = async (p) => {
    await act('saveProduct', { ...p, active: !p.active });
    setMsg({ ok: true, text: p.active ? `« ${p.name} » n'apparaît plus dans les ventes.` : `« ${p.name} » est de nouveau en vente.` });
  };

  const list = db.products.filter(
    (p) => (!cat || p.category === cat) && (p.name + ' ' + p.ref).toLowerCase().includes(q.toLowerCase())
  );

  return (
    <>
      <PageHead icon={Package} title="Produits et prix" sub="Articles, prix et formats de vente">
        <button className="btn primary" onClick={() => { setMsg(null); setOtherUnit(false); setForm(structuredClone(EMPTY)); }}><Plus size={16} /> Nouveau produit</button>
      </PageHead>
      <Msg msg={msg} />

      {form && (
        <div className="card">
          <h2>{form.id ? `Modifier « ${form.name} »` : 'Ajouter un produit'}</h2>

          <div className="form-row">
            <Field label="Nom du produit"><input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="ex. Savon B" autoFocus /></Field>
            <Field label="Code" hint="Court et unique"><input value={form.ref} onChange={(e) => set('ref', e.target.value)} placeholder="ex. SAV-C" /></Field>
            <Field label="Catégorie" optional>
              <input list="cats" value={form.category} onChange={(e) => set('category', e.target.value)} />
              <datalist id="cats">{db.categories.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
          </div>
          <div className="form-row">
            <Field label="Compté en">
              <select
                value={unitOptions.includes(form.unit) && !otherUnit ? form.unit : OTHER}
                onChange={(e) => {
                  if (e.target.value === OTHER) { setOtherUnit(true); set('unit', ''); }
                  else { setOtherUnit(false); set('unit', e.target.value); }
                }}
              >
                {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
                <option value={OTHER}>Autre…</option>
              </select>
              {(otherUnit || !unitOptions.includes(form.unit)) && (
                <input value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="ex. rouleau" aria-label="Autre unité" autoFocus />
              )}
            </Field>
            <Field label={`Alerte sous (${form.unit || 'unités'})`}><input type="number" min="0" value={form.stockMin} onChange={(e) => set('stockMin', e.target.value)} /></Field>
            {!form.id && (
              <Field label={`Stock actuel (${form.unit || 'unités'})`} optional><input type="number" min="0" value={form.initialStock} onChange={(e) => set('initialStock', e.target.value)} /></Field>
            )}
          </div>

          <details className="more-options">
            <summary>Plus d'options (prix d'achat, vente minimum, description)</summary>
            <div className="inner">
              <div className="form-row">
                <Field label={`Prix d'achat / ${form.unit || 'unité'}`} optional><input type="number" min="0" value={form.purchasePrice} onChange={(e) => set('purchasePrice', e.target.value)} /></Field>
                <Field label="Vente minimum" hint={`${num(form.minQty || 1)} ${form.unit || 'unité'} au moins`}><input type="number" min="0" value={form.minQty} onChange={(e) => set('minQty', e.target.value)} /></Field>
                <Field label="Par multiples de" hint={`${num(form.step || 1)}, ${num((form.step || 1) * 2)}, ${num((form.step || 1) * 3)}…`}><input type="number" min="0" value={form.step} onChange={(e) => set('step', e.target.value)} /></Field>
              </div>
              <Field label="Description" optional><input value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
            </div>
          </details>

          <h3>Formats de vente et prix</h3>
          <p className="hint" style={{ marginTop: 0 }}>Ex. : Pièce = 1 {form.unit || 'unité'} · Carton = 50 {form.unit || 'unités'}</p>
          <table style={{ marginBottom: 10 }}>
            <thead><tr><th>Nom du format</th><th>Contient ({form.unit || 'unités'})</th><th>Prix de vente</th><th>Soit</th><th /></tr></thead>
            <tbody>
              {form.packagings.map((p, i) => (
                <tr key={i}>
                  <td><input value={p.name} onChange={(e) => setPack(i, 'name', e.target.value)} placeholder="ex. Carton" aria-label="Nom du format" /></td>
                  <td><input type="number" value={p.coef} onChange={(e) => setPack(i, 'coef', e.target.value)} style={{ width: 90 }} aria-label="Contient" /></td>
                  <td><input type="number" value={p.price} onChange={(e) => setPack(i, 'price', e.target.value)} style={{ width: 120 }} aria-label="Prix de vente" /></td>
                  <td className="muted">1 {p.name || '?'} = {num(p.coef)} {form.unit}{p.price && p.coef ? ` · ${fmt(p.price / p.coef)} / ${form.unit}` : ''}</td>
                  <td><button className="btn small danger" onClick={() => set('packagings', form.packagings.filter((_, j) => j !== i))} title="Supprimer ce format" aria-label="Supprimer ce format"><X size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="actions">
            <button className="btn small" onClick={() => set('packagings', [...form.packagings, { name: '', coef: 1, price: '' }])}><Plus size={14} /> Ajouter un format</button>
          </div>
          <div className="actions" style={{ marginTop: 14 }}>
            <button className="btn primary" onClick={save} disabled={!form.name || !form.ref}><Save size={16} /> Enregistrer le produit</button>
            <button className="btn" onClick={() => setForm(null)}>Annuler</button>
            {(!form.name || !form.ref) && <span className="hint">Le nom et le code du produit sont obligatoires.</span>}
          </div>
        </div>
      )}

      <div className="card">
        <div className="form-row">
          <SearchInput placeholder="Chercher un produit (nom ou code)…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie">
            <option value="">Toutes les catégories</option>
            {db.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        {list.length === 0 && (
          <EmptyState icon={SearchX} title="Aucun produit trouvé"
            action={<button className="btn" onClick={() => { setQ(''); setCat(''); }}>Afficher tous les produits</button>}>
            Essayez un autre mot ou une autre catégorie.
          </EmptyState>
        )}
        <div className="table-wrap" hidden={list.length === 0}>
          <table>
            <thead>
              <tr><th className="hide-sm">Code</th><th>Produit</th><th className="hide-sm">Catégorie</th><th>Formats et prix</th><th className="hide-sm">Vente minimum</th><th>Il reste</th><th>État</th><th /></tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={p.active ? '' : 'dim'}>
                  <td className="mono hide-sm">{p.ref}</td>
                  <td><b>{p.name}</b>{!p.active && <div className="hint">Retiré de la vente</div>}</td>
                  <td className="hide-sm">{p.category}</td>
                  <td>{p.packagings.map((k) => <div key={k.id} className="nowrap">{k.name} : <b>{fmt(k.price)}</b></div>)}</td>
                  <td className="nowrap hide-sm">{num(p.minQty)} {p.unit}{p.step > 1 && <div className="hint">par {num(p.step)}</div>}</td>
                  <td>{stockBreakdown(p)}</td>
                  <td><StockBadge level={stockLevel(p)} /></td>
                  <td className="nowrap">
                    <button className="btn small" onClick={() => { setMsg(null); setOtherUnit(false); setForm(structuredClone(p)); window.scrollTo(0, 0); }}><Pencil size={14} /> Modifier</button>{' '}
                    <button className="btn small" onClick={() => toggle(p)} title={p.active ? 'Le produit ne sera plus proposé dans les ventes (il n\'est pas supprimé)' : 'Proposer à nouveau ce produit dans les ventes'}>{p.active ? <><EyeOff size={14} /> Retirer de la vente</> : <><Eye size={14} /> Remettre en vente</>}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
