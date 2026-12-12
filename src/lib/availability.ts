import "server-only";
import { and, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema, type DB, type Tx } from "@/db";
import type { Settings } from "./settings";
import {
  addDays,
  dayOfWeek,
  fromMinutes,
  holidayName,
  parisToDate,
  toMinutes,
  todayParis,
} from "./time";

type Exec = DB | Tx;

/** Statuts qui occupent des places. */
export const ACTIVE_STATUSES = ["PENDING_CONFIRMATION", "CONFIRMED", "COMPLETED"] as const;

/** Condition SQL « la réservation bloque des places » (inclut les acomptes en cours non expirés). */
export function occupiesSeats(now = new Date()) {
  return or(
    inArray(schema.reservations.status, [...ACTIVE_STATUSES]),
    and(
      eq(schema.reservations.status, "PENDING_PAYMENT"),
      gt(schema.reservations.holdExpiresAt, now),
    ),
  )!;
}

export type Slot = { time: string; remaining: number; available: boolean };
export type ServiceAvailability = {
  name: string;
  firstSeating: string;
  lastSeating: string;
  capacity: number;
  booked: number;
  remaining: number;
  slots: Slot[];
  closedReason?: string;
};
export type DayAvailability = {
  date: string;
  open: boolean;
  closedReason?: string;
  holiday?: string | null;
  services: ServiceAvailability[];
};

type Options = {
  partySize?: number;
  excludeReservationId?: number;
  /** true pour l'administration : ignore délai de prévenance et horizon. */
  admin?: boolean;
  now?: Date;
};

/**
 * Calcule les disponibilités d'une journée pour les réservations classiques
 * (hors événements). Toutes les valeurs sont recalculées depuis la base.
 */
export async function getDayAvailability(
  day: string,
  settings: Settings,
  opts: Options = {},
  exec: Exec = db,
): Promise<DayAvailability> {
  const now = opts.now ?? new Date();
  const party = Math.max(1, opts.partySize ?? 1);
  const b = settings.booking;
  const today = todayParis(now);
  const holiday = holidayName(day);
  const result: DayAvailability = { date: day, open: false, holiday, services: [] };

  if (!opts.admin) {
    if (!b.enabled) return { ...result, closedReason: "Les réservations en ligne sont suspendues." };
    if (day < today) return { ...result, closedReason: "Cette date est passée." };
    if (day > addDays(today, b.maxDaysAhead))
      return { ...result, closedReason: "Les réservations ne sont pas encore ouvertes pour cette date." };
  }

  const overrides = await exec
    .select()
    .from(schema.dateOverrides)
    .where(eq(schema.dateOverrides.date, day));
  const dayOverride = overrides.find((o) => o.serviceName === null);
  if (dayOverride?.closed)
    return { ...result, closedReason: dayOverride.reason || "Fermeture exceptionnelle." };
  if (holiday && b.closedOnPublicHolidays && !dayOverride)
    return { ...result, closedReason: `Fermé (jour férié : ${holiday}).` };

  const svc = await exec
    .select()
    .from(schema.services)
    .where(and(eq(schema.services.dayOfWeek, dayOfWeek(day)), eq(schema.services.active, true)))
    .orderBy(schema.services.firstSeating);
  if (svc.length === 0) return { ...result, closedReason: "Le restaurant ne prend pas de réservation ce jour-là." };

  const blockingEvents = await exec
    .select()
    .from(schema.events)
    .where(and(eq(schema.events.date, day), eq(schema.events.closesRegularBooking, true)));

  const resa = await exec
    .select({
      id: schema.reservations.id,
      time: schema.reservations.time,
      party: schema.reservations.partySize,
      service: schema.reservations.serviceName,
    })
    .from(schema.reservations)
    .where(
      and(
        eq(schema.reservations.date, day),
        isNull(schema.reservations.eventId),
        occupiesSeats(now),
        opts.excludeReservationId ? ne(schema.reservations.id, opts.excludeReservationId) : undefined,
      ),
    );

  const duration = b.averageDurationMinutes;
  const earliest = opts.admin ? -Infinity : now.getTime() + b.minNoticeMinutes * 60_000;

  for (const s of svc) {
    const ov = overrides.find((o) => o.serviceName === s.name);
    let capacity = ov?.capacity ?? dayOverride?.capacity ?? s.capacity;
    capacity = Math.min(capacity, b.totalCapacity);
    const mine = resa.filter((r) =>
      r.service ? r.service === s.name : r.time >= s.firstSeating && r.time <= s.lastSeating,
    );
    const booked = mine.reduce((a, r) => a + r.party, 0);
    const info: ServiceAvailability = {
      name: s.name,
      firstSeating: s.firstSeating,
      lastSeating: s.lastSeating,
      capacity,
      booked,
      remaining: Math.max(0, capacity - booked),
      slots: [],
    };
    if (ov?.closed) {
      info.closedReason = ov.reason || "Service fermé exceptionnellement.";
      info.remaining = 0;
      result.services.push(info);
      continue;
    }

    for (let m = toMinutes(s.firstSeating); m <= toMinutes(s.lastSeating); m += s.slotMinutes) {
      const time = fromMinutes(m);
      let remaining: number;
      if (b.capacityMode === "ROLLING") {
        // Occupation maximale sur l'intervalle [m, m + durée)
        const end = m + duration;
        const points = [m, ...mine.map((r) => toMinutes(r.time)).filter((x) => x > m && x < end)];
        let peak = 0;
        for (const p of points) {
          const occ = mine
            .filter((r) => toMinutes(r.time) <= p && p < toMinutes(r.time) + duration)
            .reduce((a, r) => a + r.party, 0);
          peak = Math.max(peak, occ);
        }
        remaining = Math.max(0, capacity - peak);
      } else {
        remaining = info.remaining;
      }
      const blockedByEvent = blockingEvents.some((ev) => {
        const st = toMinutes(ev.startTime);
        const en = ev.endTime ? toMinutes(ev.endTime) : 24 * 60;
        return m + duration > st && m < (en < st ? en + 1440 : en);
      });
      const tooSoon = parisToDate(day, time).getTime() < earliest;
      info.slots.push({
        time,
        remaining: blockedByEvent ? 0 : remaining,
        available: !blockedByEvent && !tooSoon && remaining >= party,
      });
    }
    result.services.push(info);
  }
  result.open = result.services.some((s) => s.slots.some((x) => x.available));
  if (!result.open && !result.closedReason) {
    result.closedReason = result.services.every((s) => s.closedReason)
      ? result.services[0]?.closedReason
      : "Plus aucune table disponible pour ce nombre de personnes.";
  }
  return result;
}

export function serviceForTime(day: DayAvailability, time: string): ServiceAvailability | undefined {
  return day.services.find((s) => s.slots.some((x) => x.time === time));
}

/** Places restantes pour un événement. `null` = pas de limite propre à l'événement. */
export async function eventRemaining(
  event: typeof schema.events.$inferSelect,
  exec: Exec = db,
  excludeReservationId?: number,
  now = new Date(),
): Promise<number | null> {
  if (event.capacity == null) return null;
  const rows = await exec
    .select({ total: sql<number>`coalesce(sum(${schema.reservations.partySize}), 0)::int` })
    .from(schema.reservations)
    .where(
      and(
        eq(schema.reservations.eventId, event.id),
        occupiesSeats(now),
        excludeReservationId ? ne(schema.reservations.id, excludeReservationId) : undefined,
      ),
    );
  return Math.max(0, event.capacity - Number(rows[0]?.total ?? 0));
}

/** Verrou transactionnel par date : sérialise les réservations concurrentes d'une même journée. */
export async function lockDay(tx: Tx, day: string) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"resa:" + day}))`);
}
