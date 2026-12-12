import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { RESERVATION_STATUSES, type ReservationStatus } from "@/db/schema";
import { isDay } from "./time";

export type ReservationFilters = { from?: string; to?: string; status?: string; q?: string; event?: string };

export function reservationWhere(f: ReservationFilters): SQL | undefined {
  const conds: (SQL | undefined)[] = [];
  if (f.from && isDay(f.from)) conds.push(gte(schema.reservations.date, f.from));
  if (f.to && isDay(f.to)) conds.push(lte(schema.reservations.date, f.to));
  if (f.status && f.status !== "ALL") {
    const list = f.status.split(",").filter((x): x is ReservationStatus => (RESERVATION_STATUSES as readonly string[]).includes(x));
    if (list.length) conds.push(inArray(schema.reservations.status, list));
  }
  if (f.event && Number(f.event)) conds.push(eq(schema.reservations.eventId, Number(f.event)));
  if (f.q && f.q.trim()) {
    const q = `%${f.q.trim().replace(/[%_\\]/g, (m) => `\\${m}`).slice(0, 80)}%`;
    conds.push(
      or(
        ilike(schema.reservations.reference, q),
        ilike(schema.customers.lastName, q),
        ilike(schema.customers.firstName, q),
        ilike(schema.customers.email, q),
        ilike(schema.customers.phone, q),
      ),
    );
  }
  return and(...conds);
}

export async function listReservations(f: ReservationFilters, limit = 100, offset = 0, order: "asc" | "desc" = "asc") {
  const o = order === "asc" ? asc : desc;
  return db
    .select({ r: schema.reservations, c: schema.customers, e: schema.events })
    .from(schema.reservations)
    .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
    .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
    .where(reservationWhere(f))
    .orderBy(o(schema.reservations.date), o(schema.reservations.time), o(schema.reservations.id))
    .limit(limit)
    .offset(offset);
}
