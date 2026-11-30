import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import seedData from '@/data/seed.json';

/*
  Stockage des données, choisi automatiquement :
  1. Upstash Redis (Vercel → Storage) si les variables d'environnement sont présentes : partagé et persistant.
  2. Sur Vercel sans Redis : fichier dans /tmp (l'app fonctionne mais les données ne sont PAS conservées).
  3. En local : data/db.json.
*/

// ── Configuration ──
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = process.env.DB_KEY || 'grossiste:db';
const LOCK_KEY = KEY + ':lock';

const FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), 'grossiste-db.json')
  : path.join(process.cwd(), 'data', 'db.json');

const seed = () => structuredClone(seedData);

export const storageMode = REDIS_URL && REDIS_TOKEN ? 'redis' : process.env.VERCEL ? 'tmp' : 'file';

// ── Redis (API REST Upstash, sans dépendance) ──
async function redis(...command) {
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    cache: 'no-store',
  });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error('Redis : ' + (data.error || r.status));
  return data.result;
}

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

// Verrou distribué : une seule écriture à la fois, même avec plusieurs instances Vercel
async function withRedisLock(fn) {
  const token = Math.random().toString(36).slice(2);
  for (let i = 0; i < 50; i++) {
    if ((await redis('SET', LOCK_KEY, token, 'NX', 'PX', '10000')) === 'OK') {
      try {
        return await fn();
      } finally {
        // Ne libère que son propre verrou
        await redis('EVAL', "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", '1', LOCK_KEY, token).catch(() => {});
      }
    }
    await sleep(100 + Math.random() * 100);
  }
  throw Object.assign(new Error('Serveur occupé, réessayez dans un instant'), { expose: true });
}

// ── Lecture / écriture ──
async function load() {
  if (storageMode === 'redis') {
    const raw = await redis('GET', KEY);
    if (raw) return JSON.parse(raw);
    const db = seed();
    await redis('SET', KEY, JSON.stringify(db));
    return db;
  }
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    const db = seed();
    await fs.writeFile(FILE, JSON.stringify(db, null, 2));
    return db;
  }
}

async function save(db) {
  if (storageMode === 'redis') return redis('SET', KEY, JSON.stringify(db));
  return fs.writeFile(FILE, JSON.stringify(db, null, 2));
}

export function readDb() {
  return load();
}

// File d'attente locale : une seule opération d'écriture à la fois dans cette instance.
let queue = Promise.resolve();

export function transaction(fn) {
  const work = async () => {
    const db = await load();
    const result = await fn(db); // si fn lève une erreur, rien n'est écrit
    await save(db);
    return result;
  };
  const run = queue.then(() => (storageMode === 'redis' ? withRedisLock(work) : work()));
  queue = run.catch(() => {});
  return run;
}

export async function resetDb() {
  return transaction(async (db) => {
    for (const k of Object.keys(db)) delete db[k];
    Object.assign(db, seed());
  });
}
