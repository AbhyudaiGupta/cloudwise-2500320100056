import { Pool } from 'pg';

const globalForPg = globalThis;

let tableEnsured = false;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getPool() {
  if (!isDatabaseConfigured()) {
    const err = new Error(
      'DATABASE_URL is not configured. Add a free Neon or Supabase Postgres connection string to your environment variables.'
    );
    err.code = 'DB_NOT_CONFIGURED';
    throw err;
  }

  if (!globalForPg.__cloudwisePgPool) {
    const connStr = process.env.DATABASE_URL;
    const isLocal = connStr.includes('localhost') || connStr.includes('127.0.0.1');
    globalForPg.__cloudwisePgPool = new Pool({
      connectionString: connStr,
      max: 5,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 10000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }

  return globalForPg.__cloudwisePgPool;
}

export async function ensureSchema() {
  const pool = getPool();
  if (tableEnsured) return pool;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      workload JSONB NOT NULL,
      result JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
      ON scenarios (created_at DESC);
  `);

  tableEnsured = true;
  return pool;
}
