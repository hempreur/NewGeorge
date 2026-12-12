import "server-only";
import { db, schema } from "@/db";
import { sql, eq } from "drizzle-orm";

/**
 * Limiteur à fenêtre fixe stocké en base (fonctionne avec plusieurs instances).
 * Retourne true si l'action est autorisée.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const now = new Date();
  const reset = new Date(now.getTime() + windowSeconds * 1000);
  const rows = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limits (key, count, reset_at) VALUES (${key}, 1, ${reset})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.reset_at < ${now} THEN 1 ELSE rate_limits.count + 1 END,
      reset_at = CASE WHEN rate_limits.reset_at < ${now} THEN ${reset} ELSE rate_limits.reset_at END
    RETURNING count
  `);
  return Number(rows.rows[0]?.count ?? 0) <= limit;
}

export async function clearRateLimit(key: string) {
  await db.delete(schema.rateLimits).where(eq(schema.rateLimits.key, key));
}
