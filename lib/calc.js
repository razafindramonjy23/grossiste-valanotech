// Règles de gestion partagées (navigateur + serveur)

export const fmt = (n) => new Intl.NumberFormat('fr-FR').format(Math.round(Number(n) || 0)) + ' Ar';
export const num = (n) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(Number(n) || 0);

export const today = () => new Date().toISOString().slice(0, 10);
export const nowIso = () => new Date().toISOString().slice(0, 19);
export const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const fmtDate = (d) => {
  if (!d) return '';
  const [y, m, j] = d.slice(0, 10).split('-');
  return `${j}/${m}/${y}` + (d.length > 10 ? ' ' + d.slice(11, 16) : '');
};

/** Contrôle d'une ligne de vente : quantité minimale + pas de vente (vente fractionnée). */
export function checkLine(product, packaging, qty) {
  qty = Number(qty);
  if (!product) return { ok: false, error: 'Produit introuvable' };
  if (!product.active) return { ok: false, error: 'Produit inactif' };
  if (!packaging) return { ok: false, error: 'Conditionnement introuvable' };
  if (!(qty > 0)) return { ok: false, error: 'Quantité invalide' };
  const baseQty = Math.round(qty * packaging.coef * 1000) / 1000;
  if (packaging.coef === 1) {
    if (product.minQty && baseQty < product.minQty)
      return { ok: false, baseQty, error: `Minimum ${product.minQty} ${product.unit}` };
    const step = Number(product.step) || 0;
    if (step > 0 && Math.round(baseQty * 1000) % Math.round(step * 1000) !== 0)
      return { ok: false, baseQty, error: `Doit être un multiple de ${step} ${product.unit}` };
  } else if (!Number.isInteger(qty)) {
    return { ok: false, baseQty, error: 'Nombre entier de conditionnements requis' };
  }
  return { ok: true, baseQty };
}

/** Calcul de la facture : sous-total → remise → HT → taxes → frais → TTC */
export function computeTotals(lines, discount, taxes, fees) {
  const subtotal = lines.reduce((s, l) => s + Number(l.qty) * Number(l.unitPrice), 0);
  const dv = Number(discount?.value) || 0;
  let dAmount = discount?.type === 'percent' ? (subtotal * dv) / 100 : dv;
  dAmount = Math.round(Math.min(Math.max(dAmount, 0), subtotal));
  const totalHT = Math.round(subtotal - dAmount);
  const taxLines = (taxes || [])
    .filter((t) => t.active)
    .map((t) => ({ name: t.name, rate: Number(t.rate), amount: Math.round((totalHT * Number(t.rate)) / 100) }));
  const totalTax = taxLines.reduce((s, t) => s + t.amount, 0);
  const f = Math.max(0, Math.round(Number(fees) || 0));
  return {
    subtotal: Math.round(subtotal),
    discount: { type: discount?.type || 'amount', value: dv, amount: dAmount },
    taxes: taxLines,
    fees: f,
    totalHT,
    totalTax,
    totalTTC: totalHT + totalTax + f,
  };
}

export function invoiceStatus(inv) {
  if (inv.status === 'Annulée') return 'Annulée';
  if (inv.balance <= 0) return 'Payée';
  if (inv.paid > 0) return 'Partiellement payée';
  return 'Impayée';
}

export const isLate = (inv) =>
  inv.status !== 'Annulée' && inv.balance > 0 && inv.dueDate && inv.dueDate < today();

export const daysLate = (inv) =>
  isLate(inv) ? Math.floor((new Date(today()) - new Date(inv.dueDate)) / 86400000) : 0;

/** Affichage du stock : « 930 kg ≈ 18 × Sac (50 kg) + 30 kg » */
export function stockBreakdown(product, qty = product.stock) {
  const big = [...(product.packagings || [])].filter((p) => p.coef > 1).sort((a, b) => b.coef - a.coef)[0];
  const base = `${num(qty)} ${product.unit}`;
  if (!big || qty < big.coef) return base;
  const n = Math.floor(qty / big.coef);
  const r = Math.round((qty - n * big.coef) * 1000) / 1000;
  return `${base} ≈ ${n} × ${big.name}${r ? ` + ${num(r)} ${product.unit}` : ''}`;
}

export function stockLevel(p) {
  if (p.stock <= 0) return 'rupture';
  if (p.stock <= p.stockMin) return 'faible';
  return 'ok';
}
