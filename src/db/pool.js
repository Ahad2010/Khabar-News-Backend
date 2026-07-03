import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Cloud Postgres providers (Neon, Supabase, etc.) require SSL.
  // rejectUnauthorized: false avoids local CA-cert issues during development.
  ssl: { rejectUnauthorized: false },
});

pool.on('error', (err) => {
  console.error('Unexpected database error:', err);
});

export default pool;
