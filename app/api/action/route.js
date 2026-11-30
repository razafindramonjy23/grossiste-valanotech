import { transaction } from '@/lib/db';
import { actions } from '@/lib/actions';

export const dynamic = 'force-dynamic';

// POST { type, payload, user } → exécute une action métier sous verrou
export async function POST(req) {
  const { type, payload, user } = await req.json();
  const fn = actions[type];
  if (!fn) return Response.json({ error: 'Action inconnue : ' + type }, { status: 400 });
  try {
    const result = await transaction((db) => fn(db, payload || {}, user || 'Admin'));
    return Response.json(result ?? { ok: true });
  } catch (e) {
    return Response.json({ error: e.expose ? e.message : 'Erreur serveur : ' + e.message }, { status: 400 });
  }
}
