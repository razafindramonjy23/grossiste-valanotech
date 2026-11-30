import fs from 'fs/promises';
import path from 'path';

const DIR = path.join(process.cwd(), 'data');
const DB = path.join(DIR, 'db.json');
const SEED = path.join(DIR, 'seed.json');

export async function readDb() {
  try {
    return JSON.parse(await fs.readFile(DB, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    const seed = await fs.readFile(SEED, 'utf8');
    await fs.writeFile(DB, seed);
    return JSON.parse(seed);
  }
}

// File d'attente : une seule opération d'écriture à la fois.
// Simule la vérification « transactionnelle » côté serveur (2 vendeurs en même temps).
let queue = Promise.resolve();

export function transaction(fn) {
  const run = queue.then(async () => {
    const db = await readDb();
    const result = await fn(db); // si fn lève une erreur, rien n'est écrit
    await fs.writeFile(DB, JSON.stringify(db, null, 2));
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

export async function resetDb() {
  return transaction(async (db) => {
    const seed = JSON.parse(await fs.readFile(SEED, 'utf8'));
    for (const k of Object.keys(db)) delete db[k];
    Object.assign(db, seed);
  });
}
