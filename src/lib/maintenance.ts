import "server-only";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { expireHolds } from "./reservations";
import { purgeExpiredSessions } from "./auth";
import { getSettings } from "./settings";
import { todayParis, addDays } from "./time";

/**
 * Tâches périodiques :
 * - libère les places des paiements expirés ;
 * - passe en « Terminée » les réservations confirmées des jours passés ;
 * - purge sessions, limiteurs et événements Stripe anciens ;
 * - RGPD : anonymise les clients inactifs au-delà de la durée de conservation,
 *   supprime les messages de contact de plus de 12 mois.
 */
export async function runMaintenance() {
  const settings = await getSettings();
  const expired = await expireHolds();
  const yesterday = addDays(todayParis(), -1);
  const completed = await db
    .update(schema.reservations)
    .set({ status: "COMPLETED", updatedAt: new Date() })
    .where(and(eq(schema.reservations.status, "CONFIRMED"), lt(schema.reservations.date, addDays(yesterday, 1))))
    .returning({ id: schema.reservations.id });
  await purgeExpiredSessions();
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.resetAt, new Date()));
  await db.delete(schema.stripeEvents).where(lt(schema.stripeEvents.processedAt, sql`now() - interval '90 days'`));
  await db.delete(schema.contactMessages).where(lt(schema.contactMessages.createdAt, sql`now() - interval '12 months'`));
  await db.delete(schema.auditLogs).where(lt(schema.auditLogs.createdAt, sql`now() - interval '24 months'`));

  const months = Math.max(6, settings.booking.retentionMonths);
  const stale = await db.execute<{ id: number }>(sql`
    SELECT c.id FROM customers c
    WHERE c.anonymized_at IS NULL
      AND c.updated_at < now() - (${months} || ' months')::interval
      AND NOT EXISTS (
        SELECT 1 FROM reservations r WHERE r.customer_id = c.id
          AND (r.date::timestamp > now() - (${months} || ' months')::interval)
      )
  `);
  const ids = stale.rows.map((r) => Number(r.id));
  if (ids.length) await anonymizeCustomers(ids);
  return { expiredHolds: expired, completed: completed.length, anonymized: ids.length };
}

export async function anonymizeCustomers(ids: number[]) {
  for (const id of ids) {
    await db
      .update(schema.customers)
      .set({
        firstName: "Client",
        lastName: "anonymisé",
        email: `anonyme-${id}@invalid.local`,
        phone: "",
        notes: null,
        anonymizedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.customers.id, id));
  }
  await db
    .update(schema.reservations)
    .set({ comment: null, internalNote: null })
    .where(inArray(schema.reservations.customerId, ids));
}
