// Accès base de données PostgreSQL.
// - Production : pg + DATABASE_URL (Supabase, Neon, ...)
// - Local / tests : PGlite, un Postgres embarqué, sans serveur à installer
//   (persistant dans server/data/pglite, ou en mémoire si PGLITE_MEMORY=1)

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    address TEXT
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
    purchase_price DOUBLE PRECISION NOT NULL DEFAULT 0,
    sale_price DOUBLE PRECISION NOT NULL DEFAULT 0,
    quantity INTEGER NOT NULL DEFAULT 0,
    alert_threshold INTEGER NOT NULL DEFAULT 5,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS movements (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('IN', 'OUT', 'ADJUST')),
    quantity INTEGER NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'RECEIVED', 'CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    received_at TIMESTAMPTZ
  );

  CREATE TABLE IF NOT EXISTS order_lines (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL,
    unit_price DOUBLE PRECISION NOT NULL DEFAULT 0
  );
`;

let backend = null;
let ready = null;

async function initPg() {
  const { default: pg } = await import('pg');
  const connectionString = process.env.DATABASE_URL;
  const pool = new pg.Pool({
    connectionString,
    max: 3,
    ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : { rejectUnauthorized: false },
  });

  const run = (client) => async (text, params = []) => {
    const result = await client.query(text, params);
    return { rows: result.rows, rowCount: result.rowCount ?? 0 };
  };

  await pool.query(SCHEMA);

  return {
    query: run(pool),
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(run(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function initPglite() {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = process.env.PGLITE_MEMORY
    ? new PGlite()
    : new PGlite(path.join(__dirname, '..', 'data', 'pglite'));
  await db.waitReady;

  const run = (target) => async (text, params = []) => {
    const result = await target.query(text, params);
    return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length };
  };

  await db.exec(SCHEMA);

  return {
    query: run(db),
    transaction: (fn) => db.transaction((tx) => fn(run(tx))),
    close: () => db.close(),
  };
}

async function init() {
  backend = process.env.DATABASE_URL ? await initPg() : await initPglite();
}

function ensureReady() {
  if (!ready) ready = init();
  return ready;
}

/** Exécute une requête ; retourne { rows, rowCount }. */
export async function query(text, params = []) {
  await ensureReady();
  return backend.query(text, params);
}

/** Exécute fn(q) dans une transaction ; q a la même signature que query. */
export async function withTransaction(fn) {
  await ensureReady();
  return backend.transaction(fn);
}

/** Ferme la connexion (utilisé par le seed et les scripts). */
export async function closeDb() {
  if (!ready) return;
  await ready;
  await backend.close();
  backend = null;
  ready = null;
}
