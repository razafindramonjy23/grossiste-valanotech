import { checkLine, computeTotals, invoiceStatus, uid, today, nowIso } from './calc';
import { isHex, normalizeTheme } from './theme';
import { LISTS } from './settings';

const fail = (msg) => {
  throw Object.assign(new Error(msg), { expose: true });
};

const findProduct = (db, id) => db.products.find((p) => p.id === id) || fail('Produit introuvable');

function addMovement(db, m) {
  db.movements.unshift({ id: uid('m'), date: nowIso(), docRef: '', ...m });
}

export const actions = {
  /* ---------- Produits ---------- */
  saveProduct(db, p, user) {
    if (!p.name?.trim()) fail('La désignation est obligatoire');
    if (!p.ref?.trim()) fail('La référence est obligatoire');
    if (db.products.some((x) => x.ref.toLowerCase() === p.ref.trim().toLowerCase() && x.id !== p.id))
      fail('Cette référence existe déjà');
    const packagings = (p.packagings || [])
      .filter((k) => k.name?.trim())
      .map((k) => ({ id: k.id || uid('k'), name: k.name.trim(), coef: Number(k.coef), price: Number(k.price) }));
    if (!packagings.length) fail('Ajoutez au moins un conditionnement');
    if (packagings.some((k) => !(k.coef > 0) || !(k.price >= 0))) fail('Coefficient / prix de conditionnement invalide');

    const data = {
      ref: p.ref.trim(),
      name: p.name.trim(),
      category: p.category || '',
      description: p.description || '',
      unit: p.unit?.trim() || 'pièce',
      purchasePrice: Number(p.purchasePrice) || 0,
      stockMin: Number(p.stockMin) || 0,
      minQty: Number(p.minQty) || 0,
      step: Number(p.step) || 0,
      active: p.active !== false,
      packagings,
    };
    if (data.category && !db.categories.includes(data.category)) db.categories.push(data.category);

    if (p.id) {
      const existing = findProduct(db, p.id);
      Object.assign(existing, data); // le stock ne se modifie que par des mouvements
      return { id: existing.id };
    }
    const initial = Number(p.initialStock) || 0;
    if (initial < 0) fail('Le stock initial ne peut pas être négatif');
    const product = { id: uid('p'), ...data, stock: initial };
    db.products.push(product);
    if (initial > 0)
      addMovement(db, {
        productId: product.id, productName: product.name, type: 'entrée', reason: 'Stock initial',
        qty: initial, packagingName: product.unit, baseQty: initial, user,
      });
    return { id: product.id };
  },

  /* ---------- Stock ---------- */
  stockIn(db, { productId, packagingId, qty, price, supplier, note }, user) {
    const product = findProduct(db, productId);
    const pack = product.packagings.find((k) => k.id === packagingId) || fail('Conditionnement introuvable');
    qty = Number(qty);
    if (!(qty > 0)) fail('Quantité invalide');
    const baseQty = Math.round(qty * pack.coef * 1000) / 1000;
    product.stock = Math.round((product.stock + baseQty) * 1000) / 1000;
    if (Number(price) > 0) product.purchasePrice = Math.round(Number(price) / pack.coef);
    addMovement(db, {
      productId, productName: product.name, type: 'entrée', reason: 'Réception' + (supplier ? ` – ${supplier}` : ''),
      qty, packagingName: pack.name, baseQty, user, note: note || '', price: Number(price) || 0,
    });
    return { stock: product.stock };
  },

  stockOut(db, { productId, packagingId, qty, reason, note }, user) {
    const product = findProduct(db, productId);
    const pack = product.packagings.find((k) => k.id === packagingId) || fail('Conditionnement introuvable');
    qty = Number(qty);
    if (!(qty > 0)) fail('Quantité invalide');
    if (!reason) fail('Le motif est obligatoire');
    const baseQty = Math.round(qty * pack.coef * 1000) / 1000;
    if (baseQty > product.stock)
      fail(`Stock négatif interdit : disponible ${product.stock} ${product.unit}, demandé ${baseQty}`);
    product.stock = Math.round((product.stock - baseQty) * 1000) / 1000;
    addMovement(db, {
      productId, productName: product.name, type: 'sortie', reason, qty, packagingName: pack.name, baseQty, user, note: note || '',
    });
    return { stock: product.stock };
  },

  /* ---------- Clients ---------- */
  saveClient(db, c) {
    if (!c.name?.trim()) fail('Le nom est obligatoire');
    const data = {
      name: c.name.trim(), company: c.company || '', phone: c.phone || '', address: c.address || '',
      email: c.email || '', type: c.type || 'Particulier', note: c.note || '',
    };
    if (c.id) {
      const ex = db.clients.find((x) => x.id === c.id) || fail('Client introuvable');
      Object.assign(ex, data);
      return { id: ex.id };
    }
    const client = { id: uid('c'), ...data };
    db.clients.push(client);
    return { id: client.id };
  },

  /* ---------- Vente → facture + sortie de stock + paiement ---------- */
  createSale(db, { clientId, lines, discount, fees, payment, dueDate }, user) {
    const client = db.clients.find((c) => c.id === clientId) || fail('Sélectionnez un client');
    if (!lines?.length) fail('Ajoutez au moins un produit');

    const need = {};
    const invLines = lines.map((l) => {
      const product = db.products.find((p) => p.id === l.productId);
      const pack = product?.packagings.find((k) => k.id === l.packagingId);
      const chk = checkLine(product, pack, l.qty);
      if (!chk.ok) fail(`${product?.name || 'Produit'} : ${chk.error}`);
      need[product.id] = (need[product.id] || 0) + chk.baseQty;
      return {
        productId: product.id, ref: product.ref, name: product.name, packagingName: pack.name, coef: pack.coef,
        qty: Number(l.qty), unitPrice: pack.price, total: Math.round(Number(l.qty) * pack.price), baseQty: chk.baseQty, unit: product.unit,
      };
    });

    // Contrôle du stock (stock négatif strictement interdit) – fait sous verrou serveur
    for (const [pid, q] of Object.entries(need)) {
      const p = findProduct(db, pid);
      if (q > p.stock) fail(`Stock insuffisant pour ${p.name} : disponible ${p.stock} ${p.unit}, demandé ${q} ${p.unit}`);
    }

    const totals = computeTotals(invLines, discount, db.settings.taxes, fees);
    const paidNow = Math.min(Math.max(Number(payment?.amount) || 0, 0), totals.totalTTC);
    if (client.walkIn && paidNow < totals.totalTTC)
      fail('Vente à crédit : elle doit être associée à un client identifié (pas « Client comptant »)');

    db.settings.invoiceCounter += 1;
    const number = db.settings.invoicePrefix + String(db.settings.invoiceCounter).padStart(4, '0');
    const invoice = {
      id: uid('i'), number, date: today(), dueDate: dueDate || '', clientId: client.id,
      clientName: client.company || client.name, user, lines: invLines, ...totals,
      paid: paidNow, balance: totals.totalTTC - paidNow, status: '',
    };
    invoice.status = invoiceStatus(invoice);
    db.invoices.unshift(invoice);

    for (const l of invLines) {
      const p = findProduct(db, l.productId);
      p.stock = Math.round((p.stock - l.baseQty) * 1000) / 1000;
      addMovement(db, {
        productId: p.id, productName: p.name, type: 'sortie', reason: 'Vente', qty: l.qty,
        packagingName: l.packagingName, baseQty: l.baseQty, user, docRef: number,
      });
    }

    if (paidNow > 0)
      db.payments.unshift({
        id: uid('pay'), date: today(), clientId: client.id, amount: paidNow, mode: payment.mode || 'Espèces',
        reference: payment.reference || '', note: 'Payé à la vente', user,
        allocations: [{ invoiceId: invoice.id, number, amount: paidNow }],
      });

    return { invoiceId: invoice.id, number };
  },

  /* ---------- Paiement (une ou plusieurs factures) ---------- */
  addPayment(db, { clientId, amount, mode, reference, note, date, allocations }, user) {
    const client = db.clients.find((c) => c.id === clientId) || fail('Client introuvable');
    amount = Math.round(Number(amount) || 0);
    if (!(amount > 0)) fail('Montant invalide');
    const allocs = (allocations || []).map((a) => ({ ...a, amount: Math.round(Number(a.amount) || 0) })).filter((a) => a.amount > 0);
    if (!allocs.length) fail('Affectez le paiement à au moins une facture');
    const sum = allocs.reduce((s, a) => s + a.amount, 0);
    if (sum !== amount) fail(`Le total affecté (${sum}) doit être égal au montant du paiement (${amount})`);

    const touched = allocs.map((a) => {
      const inv = db.invoices.find((i) => i.id === a.invoiceId) || fail('Facture introuvable');
      if (inv.clientId !== client.id) fail(`${inv.number} n'appartient pas à ce client`);
      if (inv.status === 'Annulée') fail(`${inv.number} est annulée`);
      if (a.amount > inv.balance) fail(`${inv.number} : le montant dépasse le reste à payer (${inv.balance})`);
      return [inv, a];
    });
    for (const [inv, a] of touched) {
      inv.paid += a.amount;
      inv.balance -= a.amount;
      inv.status = invoiceStatus(inv);
      a.number = inv.number;
    }
    const pay = {
      id: uid('pay'), date: date || today(), clientId, amount, mode: mode || 'Espèces',
      reference: reference || '', note: note || '', user, allocations: allocs.map(({ invoiceId, number, amount }) => ({ invoiceId, number, amount })),
    };
    db.payments.unshift(pay);
    return { id: pay.id };
  },

  /* ---------- Thème (couleurs du back-office) ---------- */
  saveTheme(db, { primary, secondary }) {
    if (!isHex(primary) || !isHex(secondary)) fail('Couleur invalide (format attendu : #RRGGBB)');
    db.settings.theme = normalizeTheme({ primary, secondary });
    return { ok: true, theme: db.settings.theme };
  },

  /* ---------- Listes paramétrables (unités, catégories, moyens de paiement, raisons) ---------- */
  listAdd(db, { list, value }) {
    const L = LISTS[list] || fail('Liste inconnue');
    const v = (value || '').trim();
    if (!v) fail('Le nom est vide');
    const items = L.init(db);
    if (items.some((x) => x.toLowerCase() === v.toLowerCase())) fail(`« ${v} » existe déjà`);
    items.push(v);
    return { ok: true };
  },

  listRename(db, { list, from, to }) {
    const L = LISTS[list] || fail('Liste inconnue');
    const v = (to || '').trim();
    if (!v) fail('Le nom est vide');
    const items = L.init(db);
    const i = items.indexOf(from);
    if (i < 0) fail('Élément introuvable');
    if (v !== from && items.some((x) => x.toLowerCase() === v.toLowerCase() && x !== from)) fail(`« ${v} » existe déjà`);
    items[i] = v;
    L.rename(db, from, v);
    return { ok: true };
  },

  listRemove(db, { list, value }) {
    const L = LISTS[list] || fail('Liste inconnue');
    const items = L.init(db);
    if (L.lock && L.used(db, value) > 0) fail(`« ${value} » est encore utilisé par ${L.used(db, value)} ${L.usedLabel}`);
    if (L.min && items.length <= L.min) fail('Il faut garder au moins un élément');
    const i = items.indexOf(value);
    if (i < 0) fail('Élément introuvable');
    items.splice(i, 1);
    return { ok: true };
  },

  listMove(db, { list, value, dir }) {
    const L = LISTS[list] || fail('Liste inconnue');
    const items = L.init(db);
    const i = items.indexOf(value);
    const j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= items.length) return { ok: true };
    [items[i], items[j]] = [items[j], items[i]];
    return { ok: true };
  },

  /* ---------- Entreprise (en-tête des factures) et numérotation ---------- */
  saveCompany(db, { company, invoicePrefix }) {
    const c = company || {};
    const name = (c.name || '').trim();
    if (!name) fail("Le nom de l'entreprise est obligatoire");
    const email = (c.email || '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Adresse email invalide');
    const prefix = (invoicePrefix ?? db.settings.invoicePrefix ?? '').trim();
    if (!/^[A-Za-z0-9\-_/]{0,10}$/.test(prefix)) fail('Préfixe : 10 caractères max (lettres, chiffres, - _ /)');
    const clean = (v) => (v || '').toString().trim();
    db.settings.company = {
      name, address: clean(c.address), phone: clean(c.phone), email,
      nif: clean(c.nif), stat: clean(c.stat), footer: clean(c.footer),
    };
    db.settings.invoicePrefix = prefix;
    return { ok: true };
  },

  /* ---------- Taxes ---------- */
  saveTax(db, { id, name, rate, active }) {
    const n = (name || '').trim();
    const r = Number(rate);
    if (!n) fail('Le nom de la taxe est obligatoire');
    if (!Number.isFinite(r) || r < 0 || r > 100) fail('Le taux doit être entre 0 et 100 %');
    const taxes = (db.settings.taxes ||= []);
    if (id) {
      const t = taxes.find((x) => x.id === id) || fail('Taxe introuvable');
      Object.assign(t, { name: n, rate: r, active: !!active });
    } else {
      taxes.push({ id: uid('t'), name: n, rate: r, active: active !== false });
    }
    return { ok: true };
  },

  deleteTax(db, { id }) {
    const taxes = db.settings.taxes || [];
    const i = taxes.findIndex((x) => x.id === id);
    if (i < 0) fail('Taxe introuvable');
    taxes.splice(i, 1);
    return { ok: true };
  },

  /* ---------- Annulation de facture (avec motif, historique conservé) ---------- */
  cancelInvoice(db, { invoiceId, reason }, user) {
    const inv = db.invoices.find((i) => i.id === invoiceId) || fail('Facture introuvable');
    if (inv.status === 'Annulée') fail('Facture déjà annulée');
    if (!reason?.trim()) fail("Le motif d'annulation est obligatoire");
    if (inv.paid > 0) fail('Cette facture a déjà des paiements : annulation non gérée dans la démo');
    for (const l of inv.lines) {
      const p = db.products.find((x) => x.id === l.productId);
      if (!p) continue;
      p.stock = Math.round((p.stock + l.baseQty) * 1000) / 1000;
      addMovement(db, {
        productId: p.id, productName: p.name, type: 'entrée', reason: 'Annulation facture', qty: l.qty,
        packagingName: l.packagingName, baseQty: l.baseQty, user, docRef: inv.number,
      });
    }
    inv.status = 'Annulée';
    inv.cancel = { reason: reason.trim(), user, date: nowIso() };
    return { ok: true };
  },
};
