import { readDb, transaction, resetDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

// GET : tout le JSON
export async function GET() {
  return Response.json(await readDb());
}

// PUT : remplace tout le JSON (éditeur de la page « Données JSON »)
export async function PUT(req) {
  let next;
  try {
    next = await req.json();
  } catch {
    return Response.json({ error: 'JSON invalide' }, { status: 400 });
  }
  const required = ['settings', 'products', 'clients', 'invoices', 'payments', 'movements'];
  const missing = required.filter((k) => !(k in next));
  if (missing.length) return Response.json({ error: 'Clés manquantes : ' + missing.join(', ') }, { status: 400 });
  await transaction((db) => {
    for (const k of Object.keys(db)) delete db[k];
    Object.assign(db, next);
  });
  return Response.json({ ok: true });
}

// DELETE : réinitialise avec data/seed.json
export async function DELETE() {
  await resetDb();
  return Response.json({ ok: true });
}
