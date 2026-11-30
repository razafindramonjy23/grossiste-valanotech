// ── Listes paramétrables depuis le back-office ──

export const DEFAULT_UNITS = ['pièce', 'kg', 'g', 'litre', 'bouteille', 'boîte', 'sachet', 'paquet', 'sac', 'carton', 'bidon', 'mètre'];

/**
 * Chaque liste : où elle est stockée, combien d'éléments l'utilisent,
 * et ce qu'un renommage doit mettre à jour (l'historique financier n'est jamais réécrit).
 */
export const LISTS = {
  units: {
    title: 'Unités de comptage',
    help: 'Proposées dans « Compté en » pour les produits',
    get: (db) => db.settings.units || DEFAULT_UNITS,
    init: (db) => (db.settings.units ||= [...DEFAULT_UNITS]),
    used: (db, v) => db.products.filter((p) => p.unit === v).length,
    usedLabel: 'produit(s)',
    rename: (db, from, to) => db.products.forEach((p) => { if (p.unit === from) p.unit = to; }),
    lock: true,
  },
  categories: {
    title: 'Catégories de produits',
    help: 'Pour classer et filtrer les produits',
    get: (db) => db.categories || [],
    init: (db) => (db.categories ||= []),
    used: (db, v) => db.products.filter((p) => p.category === v).length,
    usedLabel: 'produit(s)',
    rename: (db, from, to) => db.products.forEach((p) => { if (p.category === from) p.category = to; }),
    lock: true,
  },
  paymentModes: {
    title: 'Moyens de paiement',
    help: 'Proposés à la vente et à l\'encaissement',
    get: (db) => db.settings.paymentModes || [],
    init: (db) => (db.settings.paymentModes ||= []),
    used: (db, v) => db.payments.filter((p) => p.mode === v).length,
    usedLabel: 'paiement(s) passés',
    rename: () => {},
    lock: false,
    min: 1,
  },
  stockOutReasons: {
    title: 'Raisons de sortie de stock',
    help: 'Proposées pour une perte, une casse…',
    get: (db) => db.settings.stockOutReasons || [],
    init: (db) => (db.settings.stockOutReasons ||= []),
    used: (db, v) => db.movements.filter((m) => m.type === 'sortie' && m.reason === v).length,
    usedLabel: 'sortie(s) passées',
    rename: () => {},
    lock: false,
    min: 1,
  },
};
