// Aperçu sans Stripe : désactive l'acompte (si rien n'est encore réglé) pour tester le parcours.
import pg from "pg";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await pool.query(
  "INSERT INTO settings(key, value) VALUES ('deposit', $1::jsonb) ON CONFLICT (key) DO NOTHING",
  [JSON.stringify({ mode: "NONE", amountCents: 1000 })],
);
await pool.end();
