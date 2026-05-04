const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn('[db] DATABASE_URL is not set');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wallet_refs (
      wallet TEXT PRIMARY KEY,
      ref_code TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS swaps (
      tx_hash TEXT PRIMARY KEY,
      wallet TEXT,
      ref_code TEXT,
      amount_in TEXT,
      amount_out TEXT,
      is_buy BOOLEAN,
      block_number BIGINT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Add is_buy column if it doesn't exist (migration for existing DBs)
  await pool.query(`
    ALTER TABLE swaps ADD COLUMN IF NOT EXISTS is_buy BOOLEAN;
  `);

  // Backfill is_buy for existing rows: URANO (token0, 18 decimals) raw amounts
  // are always much larger than USDC (token1, 6 decimals) for any meaningful swap.
  // If amount_out is a large number (>= 15 digits) it's a URANO amount, so it's a buy.
  await pool.query(`
    UPDATE swaps SET is_buy = (LENGTH(amount_out) >= 15)
    WHERE is_buy IS NULL;
  `);

  await pool.query(`CREATE INDEX IF NOT EXISTS idx_swaps_wallet ON swaps (wallet);`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_wallet_refs_ref_code ON wallet_refs (ref_code);`);
}

module.exports = { pool, init };
