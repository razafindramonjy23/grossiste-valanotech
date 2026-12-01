'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDb } from '@/lib/useDb';
import { checkLine, computeTotals, fmt, num } from '@/lib/calc';
import { EmptyState, Field, Loading, Msg, PageHead, PayModes, SearchInput } from '@/components/ui';
import { CircleCheck, CircleX, Trash2, Check, ShoppingCart, ShoppingBasket, TriangleAlert, Minus, Plus } from 'lucide-react';

let k = 0;

export default function Vente() {
  const { db, act } = useDb();
  const router = useRouter();
  const [clientId, setClientId] = useState('c0');
  const [lines, setLines] = useState([]);
  const [search, setSearch] = useState('');
  const [discount, setDiscount] = useState({ type: 'percent', value: '' });
  const [fees, setFees] = useState('');
  const [pay, setPay] = useState({ amount: null, mode: 'Espèces', reference: '' });
  const [dueDate, setDueDate] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  // Client pré-sélectionné depuis la fiche client (?client=…)
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('client');
    if (c) setClientId(c);
  }, []);

  const view = useMemo(() => {
    if (!db) return null;
    const need = {};
    const rows = lines.map((l) => {
      const product = db.products.find((p) => p.id === l.productId);
      const pack = product?.packagings.find((x) => x.id === l.packagingId);
      const chk = checkLine(product, pack, l.qty);
      if (chk.baseQty) need[product.id] = (need[product.id] || 0) + chk.baseQty;
      return { ...l, product, pack, chk, total: (Number(l.qty) || 0) * (pack?.price || 0) };
    });
    rows.forEach((r) => {
      if (r.chk.ok && need[r.product.id] > r.product.stock)
        r.chk = { ok: false, error: `Stock insuffisant : ${num(r.product.stock)} ${r.product.unit} disponibles (demandé ${num(need[r.product.id])})` };
    });
    const valid = rows.filter((r) => r.chk.ok).map((r) => ({ qty: r.qty, unitPrice: r.pack.price }));
    const totals = computeTotals(valid, discount, db.settings.taxes, fees);
    return { rows, totals, ok: rows.length > 0 && rows.every((r) => r.chk.ok) };
  }, [db, lines, discount, fees]);

  if (!db) return <Loading />;

  const client = db.clients.find((c) => c.id === clientId);
  const products = db.products.filter(
    (p) => p.active && (p.name + ' ' + p.ref + ' ' + p.category).toLowerCase().includes(search.toLowerCase())
  );
  // Client de passage : le total est proposé par défaut (il suit le panier) tant que rien n'est saisi
  const payAmount = pay.amount ?? (client?.walkIn && view.totals.totalTTC > 0 ? view.totals.totalTTC : '');
  const paid = Math.min(Number(payAmount) || 0, view.totals.totalTTC);
  const rest = view.totals.totalTTC - paid;
  const creditBlocked = client?.walkIn && rest > 0 && view.totals.totalTTC > 0;
  // Pourquoi le bouton « Valider » est grisé, en clair
  const why = lines.length === 0
    ? 'Ajoutez au moins un produit au panier (étape 2).'
    : !view.ok
      ? 'Corrigez les lignes en rouge dans le panier (étape 3).'
      : creditBlocked
        ? 'Un « client comptant » doit tout payer : cliquez sur « Le client paie tout » ou choisissez un client enregistré.'
        : '';
  const Step = ({ n, done, children }) => (
    <h2 className={'step-title' + (done ? ' done' : '')}>
      <span className="step-num">{done ? <Check size={15} /> : n}</span>{children}
    </h2>
  );

  const addLine = (p) => {
    const pack = p.packagings[p.packagings.length - 1];
    setLines((ls) => [...ls, { key: ++k, productId: p.id, packagingId: pack.id, qty: pack.coef === 1 ? p.minQty || 1 : 1 }]);
    setMsg(null);
  };
  const upd = (key, field, v) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, [field]: v } : l)));
  // Boutons − / + : avancent du « pas de vente » pour la pièce, de 1 pour les gros formats
  const bump = (r, dir) => {
    const step = r.pack?.coef === 1 ? Number(r.product.step) || 1 : 1;
    const next = Math.max(0, (Number(r.qty) || 0) + dir * step);
    upd(r.key, 'qty', next);
  };

  const submit = async () => {
    setBusy(true);
    try {
      const r = await act('createSale', {
        clientId, dueDate, fees, discount,
        lines: lines.map(({ productId, packagingId, qty }) => ({ productId, packagingId, qty })),
        payment: { ...pay, amount: paid },
      });
      router.push(`/factures/${r.invoiceId}?new=1`);
    } catch (e) {
      setMsg({ ok: false, text: e.message });
      setBusy(false);
    }
  };

  return (
    <>
      <PageHead icon={ShoppingCart} title="Nouvelle vente" sub="Facture et stock mis à jour automatiquement" />
      <Msg msg={msg} />
      <div className="split">
        <div>
          <div className="card">
            <Step n={1} done={!!client}>À qui vendez-vous ?</Step>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} style={{ width: '100%' }} aria-label="Client">
              {db.clients.map((c) => (
                <option key={c.id} value={c.id}>{c.company ? `${c.company} (${c.name})` : c.name}</option>
              ))}
            </select>
            {client?.walkIn && <p className="hint">Client de passage : paiement complet obligatoire.</p>}
          </div>

          <div className="card">
            <Step n={2} done={lines.length > 0}>Ajoutez les produits</Step>
            <SearchInput placeholder="Chercher un produit (nom, code, catégorie)…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 10 }} />
            <div className="product-pick">
              {products.map((p) => (
                <button key={p.id} onClick={() => addLine(p)} disabled={p.stock <= 0} title={p.packagings.map((x) => `${x.name} : ${fmt(x.price)}`).join('\n')}>
                  <b>{p.name}</b>
                  <span className="pp-price">{fmt(p.packagings[p.packagings.length - 1].price)} <small>/ {p.packagings[p.packagings.length - 1].name}</small></span>
                  <small className={'stock-dot ' + (p.stock <= 0 ? 'out' : p.stock <= (p.stockMin || 0) ? 'low' : 'ok')}>
                    {p.stock <= 0 ? 'Épuisé' : `${num(p.stock)} ${p.unit}`}
                  </small>
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <Step n={3} done={view.ok}>Panier : vérifiez les quantités</Step>
            {view.rows.length === 0 && <EmptyState icon={ShoppingBasket} title="Le panier est vide">Cliquez sur un produit ci-dessus pour l'ajouter.</EmptyState>}
            {view.rows.length > 0 && (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Produit</th><th>Vendu par</th><th>Quantité</th><th className="right">Prix unitaire</th><th className="right">Total</th><th /></tr></thead>
                  <tbody>
                    {view.rows.map((r) => (
                      <tr key={r.key}>
                        <td>
                          <b>{r.product.name}</b>
                          <div className={'hint ' + (r.chk.ok ? 'ok' : 'err')}>
                            {r.chk.ok ? <CircleCheck size={14} /> : <CircleX size={14} />}{' '}
                            {r.chk.ok ? `${num(r.chk.baseQty)} ${r.product.unit} seront retirés du stock` : r.chk.error}
                          </div>
                        </td>
                        <td>
                          <select value={r.packagingId} onChange={(e) => upd(r.key, 'packagingId', e.target.value)} aria-label="Vendu par">
                            {r.product.packagings.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                          </select>
                        </td>
                        <td>
                          <div className="stepper">
                            <button type="button" onClick={() => bump(r, -1)} aria-label="Moins"><Minus size={16} /></button>
                            <input type="number" min="0" inputMode="decimal" value={r.qty} onChange={(e) => upd(r.key, 'qty', e.target.value)} aria-label="Quantité" />
                            <button type="button" onClick={() => bump(r, 1)} aria-label="Plus"><Plus size={16} /></button>
                          </div>
                        </td>
                        <td className="right nowrap">{fmt(r.pack?.price)}</td>
                        <td className="right nowrap"><b>{fmt(r.total)}</b></td>
                        <td><button className="btn small danger" onClick={() => setLines((ls) => ls.filter((l) => l.key !== r.key))} title="Retirer du panier" aria-label="Retirer du panier"><Trash2 size={15} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ position: 'sticky', top: 16 }}>
          <Step n={4} done={false}>Paiement et validation</Step>
          <div className="form-row">
            <Field label="Remise" optional>
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="number" value={discount.value} onChange={(e) => setDiscount({ ...discount, value: e.target.value })} style={{ flex: 1 }} />
                <select value={discount.type} onChange={(e) => setDiscount({ ...discount, type: e.target.value })}>
                  <option value="percent">%</option>
                  <option value="amount">Ar</option>
                </select>
              </div>
            </Field>
            <Field label="Livraison" optional><input type="number" min="0" value={fees} onChange={(e) => setFees(e.target.value)} /></Field>
          </div>

          <table className="totals">
            <tbody>
              <tr><td>Sous-total</td><td className="right">{fmt(view.totals.subtotal)}</td></tr>
              {view.totals.discount.amount > 0 && <tr><td>Remise</td><td className="right">− {fmt(view.totals.discount.amount)}</td></tr>}
              <tr><td>Total hors taxes</td><td className="right">{fmt(view.totals.totalHT)}</td></tr>
              {view.totals.taxes.map((t) => <tr key={t.name}><td>{t.name} {t.rate} %</td><td className="right">{fmt(t.amount)}</td></tr>)}
              {view.totals.fees > 0 && <tr><td>Frais</td><td className="right">{fmt(view.totals.fees)}</td></tr>}
              <tr className="grand"><td>Total à payer</td><td className="right">{fmt(view.totals.totalTTC)}</td></tr>
            </tbody>
          </table>

          <div className="form-row" style={{ marginTop: 14 }}>
            <Field label="Payé maintenant" hint="Vide = paiera plus tard">
              <input type="number" min="0" value={payAmount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
              <button className="btn small" style={{ marginTop: 4 }} onClick={() => setPay({ ...pay, amount: view.totals.totalTTC })}>Le client paie tout</button>
            </Field>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Payé par</span>
              <PayModes modes={db.settings.paymentModes} value={pay.mode} onChange={(m) => setPay({ ...pay, mode: m })} />
            </div>
          </div>
          {pay.mode !== 'Espèces' && (
            <Field label="Référence" optional hint="Code SMS ou n° de chèque" style={{ marginBottom: 10 }}>
              <input value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
            </Field>
          )}
          {rest > 0 && !client?.walkIn && (
            <Field label="Reste à payer avant le" optional style={{ marginBottom: 10 }}>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
          )}
          <table className="totals">
            <tbody>
              <tr><td>Payé maintenant</td><td className="right">{fmt(paid)}</td></tr>
              <tr><td><b>Reste à payer</b></td><td className="right" style={{ color: rest > 0 ? 'var(--red)' : 'var(--green)' }}><b>{fmt(rest)}</b></td></tr>
            </tbody>
          </table>
          <button className="btn big primary" style={{ marginTop: 12 }} disabled={!view.ok || creditBlocked || busy} onClick={submit}>
            {busy ? 'Enregistrement…' : <><Check size={18} /> Valider la vente</>}
          </button>
          {why ? (
            <p className="why"><TriangleAlert size={15} /> {why}</p>
          ) : (
            null
          )}
        </div>
      </div>
    </>
  );
}
