'use client';
import { useState } from 'react';
import { useDb } from '@/lib/useDb';
import { fmtDate, num, stockBreakdown, stockLevel } from '@/lib/calc';
import { EmptyState, Field, Loading, Msg, PageHead, StockBadge } from '@/components/ui';
import { ArrowLeftRight, PackagePlus, PackageMinus, MousePointerClick, TriangleAlert } from 'lucide-react';

export default function Stock() {
  const { db, act } = useDb();
  const [mode, setMode] = useState('in');
  const [f, setF] = useState({ productId: '', packagingId: '', qty: '', price: '', supplier: '', reason: '', note: '' });
  const [msg, setMsg] = useState(null);
  const [filter, setFilter] = useState('');

  if (!db) return <Loading />;

  const product = db.products.find((p) => p.id === f.productId);
  const pack = product?.packagings.find((k) => k.id === f.packagingId);
  const base = pack && Number(f.qty) > 0 ? Number(f.qty) * pack.coef : 0;
  const after = product ? product.stock + (mode === 'in' ? base : -base) : 0;

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const pickProduct = (id) => {
    const p = db.products.find((x) => x.id === id);
    setF((x) => ({ ...x, productId: id, packagingId: p?.packagings[p.packagings.length - 1]?.id || '' }));
  };

  const submit = async () => {
    try {
      await act(mode === 'in' ? 'stockIn' : 'stockOut', f);
      setMsg({ ok: true, text: `C'est enregistré : ${mode === 'in' ? '+' : '−'}${num(base)} ${product.unit} de ${product.name}. Nouveau stock : ${num(after)} ${product.unit}.` });
      setF((x) => ({ ...x, qty: '', price: '', note: '' }));
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
  };

  const moves = db.movements.filter((m) => !filter || m.productId === filter);

  return (
    <>
      <PageHead icon={ArrowLeftRight} title="Entrées / sorties" sub="Réceptions, pertes et historique" />
      <div className="split">
        <div>
          <div className="card">
            <h2>Ce qu'il y a en stock</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Produit</th><th>Il reste</th><th className="right">Alerte sous</th><th>État</th></tr></thead>
                <tbody>
                  {db.products.map((p) => (
                    <tr key={p.id} className={'clickable' + (f.productId === p.id ? ' selected' : '')} onClick={() => pickProduct(p.id)}>
                      <td><b>{p.name}</b> <span className="muted mono">{p.ref}</span></td>
                      <td>{stockBreakdown(p)}</td>
                      <td className="right">{num(p.stockMin)}</td>
                      <td><StockBadge level={stockLevel(p)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="page-head" style={{ marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>Historique des entrées et sorties</h2>
              <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrer par produit">
                <option value="">Tous les produits</option>
                {db.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Produit</th><th>Sens</th><th className="hide-sm">Raison</th><th className="right hide-sm">Quantité</th><th className="right">Effet</th><th className="hide-sm">Par</th><th className="hide-sm">Document</th></tr></thead>
                <tbody>
                  {moves.map((m) => {
                    const p = db.products.find((x) => x.id === m.productId);
                    return (
                      <tr key={m.id}>
                        <td className="nowrap">{fmtDate(m.date)}</td>
                        <td>{m.productName}</td>
                        <td><span className={'badge ' + (m.type === 'entrée' ? 'in' : 'out')}>{m.type === 'entrée' ? 'Entrée' : 'Sortie'}</span></td>
                        <td className="hide-sm">{m.reason}{m.note ? <div className="hint">{m.note}</div> : null}</td>
                        <td className="right nowrap hide-sm">{num(m.qty)} {m.packagingName}</td>
                        <td className="right nowrap"><b>{m.type === 'entrée' ? '+' : '−'}{num(m.baseQty)}</b> {p?.unit}</td>
                        <td className="hide-sm">{m.user}</td>
                        <td className="hide-sm">{m.docRef}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card action-first" style={{ position: 'sticky', top: 16 }}>
          <h2>Que voulez-vous faire ?</h2>
          <div className="tabs" role="group">
            <button className={mode === 'in' ? 'on' : ''} onClick={() => { setMode('in'); setMsg(null); }} aria-pressed={mode === 'in'}><PackagePlus size={15} style={{ verticalAlign: -3 }} /> Marchandise reçue</button>
            <button className={mode === 'out' ? 'on' : ''} onClick={() => { setMode('out'); setMsg(null); }} aria-pressed={mode === 'out'}><PackageMinus size={15} style={{ verticalAlign: -3 }} /> Perte / casse</button>
          </div>
          <Msg msg={msg} />
          <Field label="Produit" style={{ marginBottom: 10 }}>
            <select value={f.productId} onChange={(e) => pickProduct(e.target.value)}>
              <option value="">— Choisir un produit —</option>
              {db.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          {!product && <EmptyState icon={MousePointerClick} title="Choisissez un produit" />}
          {product && (
            <>
              <div className="form-row">
                <Field label="Compté en">
                  <select value={f.packagingId} onChange={(e) => set('packagingId', e.target.value)}>
                    {product.packagings.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </select>
                </Field>
                <Field label="Combien ?"><input type="number" min="0" inputMode="decimal" value={f.qty} onChange={(e) => set('qty', e.target.value)} autoFocus /></Field>
              </div>
              {mode === 'in' ? (
                <div className="form-row">
                  <Field label={`Prix d'achat par ${pack?.name || 'unité'}`} optional><input type="number" min="0" value={f.price} onChange={(e) => set('price', e.target.value)} /></Field>
                  <Field label="Fournisseur" optional><input value={f.supplier} onChange={(e) => set('supplier', e.target.value)} /></Field>
                </div>
              ) : (
                <Field label="Pourquoi ?" hint="Obligatoire pour une sortie" style={{ marginBottom: 10 }}>
                  <select value={f.reason} onChange={(e) => set('reason', e.target.value)}>
                    <option value="">— Choisir la raison —</option>
                    {db.settings.stockOutReasons.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </Field>
              )}
              <Field label="Remarque" optional style={{ marginBottom: 12 }}><input value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="ex. n° de bon de livraison" /></Field>

              <div className="summary-box">
                <table className="totals">
                  <tbody>
                    <tr><td>En stock maintenant</td><td className="right">{num(product.stock)} {product.unit}</td></tr>
                    <tr><td>{mode === 'in' ? 'On ajoute' : 'On retire'}{pack && pack.coef !== 1 ? ` (${num(f.qty || 0)} ${pack.name} × ${num(pack.coef)})` : ''}</td><td className="right"><b>{mode === 'in' ? '+' : '−'}{num(base)} {product.unit}</b></td></tr>
                    <tr className="grand"><td>Il y aura</td><td className="right" style={{ color: after < 0 ? 'var(--red)' : undefined }}>{num(after)} {product.unit}</td></tr>
                  </tbody>
                </table>
                {after < 0 && <p className="hint err">Impossible : vous ne pouvez pas retirer plus que ce qu'il y a en stock.</p>}
              </div>
              <button className={'btn big ' + (mode === 'in' ? 'success' : 'primary')} onClick={submit} disabled={!base || after < 0 || (mode === 'out' && !f.reason)}>
                {mode === 'in' ? <><PackagePlus size={18} /> Ajouter au stock</> : <><PackageMinus size={18} /> Retirer du stock</>}
              </button>
              {(!base || (mode === 'out' && !f.reason)) && (
                <p className="why"><TriangleAlert size={15} /> {!base ? 'Indiquez combien.' : 'Choisissez la raison de la sortie.'}</p>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
