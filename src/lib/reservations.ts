import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { getSettings, type Settings } from "./settings";
import { eventRemaining, getDayAvailability, lockDay, serviceForTime } from "./availability";
import { appUrl, randomToken, sha256 } from "./security";
import { getStripe, stripeConfigured } from "./stripe";
import { renderMail, sendMail } from "./email";
import { formatDay, formatEuros, formatTime, parisToDate } from "./time";
import type { ReservationStatus } from "@/db/schema";

export type Reservation = typeof schema.reservations.$inferSelect;
export type Customer = typeof schema.customers.$inferSelect;
export type EventRow = typeof schema.events.$inferSelect;

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  PENDING_PAYMENT: "En attente de paiement",
  PENDING_CONFIRMATION: "En attente de confirmation",
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  REFUSED: "Refusée",
  COMPLETED: "Terminée",
  NO_SHOW: "Absence du client",
  EXPIRED: "Expirée (paiement non abouti)",
};

export class BookingError extends Error {
  constructor(
    message: string,
    public code: "UNAVAILABLE" | "INVALID" | "PAYMENT" | "NOT_FOUND" = "INVALID",
  ) {
    super(message);
  }
}

/* --------------------------------- Acompte ---------------------------------- */
export function computeDeposit(settings: Settings, partySize: number, event?: EventRow | null): number {
  const d = settings.deposit;
  let cents = 0;
  if (event?.depositPerPersonCents != null) {
    cents = event.depositPerPersonCents * partySize;
  } else {
    switch (d.mode) {
      case "NONE":
        return 0;
      case "PER_PERSON":
        cents = d.amountCents * partySize;
        break;
      case "PER_RESERVATION":
        cents = d.amountCents;
        break;
      case "PERCENT": {
        const base = (event?.pricePerPersonCents ?? d.estimatedSpendPerPersonCents) * partySize;
        cents = Math.round((base * d.percent) / 100);
        break;
      }
    }
  }
  if (cents <= 0) return 0;
  cents = Math.max(cents, d.minimumCents);
  return Math.max(cents, 50); // minimum technique Stripe : 0,50 €
}

/* -------------------------------- Utilitaires ------------------------------- */
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newReference() {
  let s = "NG-";
  for (let i = 0; i < 6; i++) s += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return s;
}

export async function addHistory(
  exec: Tx | typeof db,
  reservationId: number,
  actor: "ADMIN" | "CUSTOMER" | "SYSTEM",
  action: string,
  changes?: Record<string, unknown> | null,
  adminId?: number | null,
) {
  await exec.insert(schema.reservationHistory).values({
    reservationId,
    actor,
    action,
    changes: changes ?? null,
    adminId: adminId ?? null,
  });
}

async function upsertCustomer(
  tx: Tx,
  c: { firstName: string; lastName: string; email: string; phone: string },
): Promise<Customer> {
  const existing = await tx
    .select()
    .from(schema.customers)
    .where(sql`lower(${schema.customers.email}) = lower(${c.email})`)
    .limit(1);
  if (existing[0]) {
    const [u] = await tx
      .update(schema.customers)
      .set({ firstName: c.firstName, lastName: c.lastName, phone: c.phone, updatedAt: new Date(), anonymizedAt: null })
      .where(eq(schema.customers.id, existing[0].id))
      .returning();
    return u!;
  }
  const [n] = await tx.insert(schema.customers).values(c).returning();
  return n!;
}

/* ---------------------------- Création de réservation ---------------------------- */
export type NewReservationInput = {
  date: string;
  time: string;
  partySize: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  comment?: string | null;
  eventId?: number | null;
  termsAccepted: boolean;
};

export async function createReservation(
  input: NewReservationInput,
  ctx: { source: "ONLINE" | "ADMIN"; adminId?: number; status?: ReservationStatus; skipDeposit?: boolean; holdMinutes?: number },
): Promise<{ reservation: Reservation; manageToken: string; customer: Customer }> {
  const settings = await getSettings();
  const isAdmin = ctx.source === "ADMIN";
  if (!isAdmin && !input.termsAccepted)
    throw new BookingError("Vous devez accepter les conditions de réservation.");
  if (!isAdmin && input.partySize > settings.booking.maxPartySizeOnline)
    throw new BookingError(settings.booking.largeGroupMessage);
  if (input.partySize < (isAdmin ? 1 : settings.booking.minPartySize))
    throw new BookingError("Nombre de personnes invalide.");

  const manageToken = randomToken(32);

  return db.transaction(async (tx) => {
    let event: EventRow | null = null;
    let serviceName: string | null = null;
    let time = input.time;
    let date = input.date;

    if (input.eventId) {
      const evRows = await tx.select().from(schema.events).where(eq(schema.events.id, input.eventId)).limit(1);
      event = evRows[0] ?? null;
      if (!event || (!isAdmin && (!event.published || !event.bookingEnabled)))
        throw new BookingError("Les réservations ne sont pas ouvertes pour cet événement.", "NOT_FOUND");
      date = event.date;
      time = event.startTime;
      await lockDay(tx, date);
      if (!isAdmin && parisToDate(date, time).getTime() < Date.now())
        throw new BookingError("Cet événement est déjà passé.");
      const remaining = await eventRemaining(event, tx);
      if (remaining !== null && remaining < input.partySize)
        throw new BookingError(
          remaining === 0
            ? "Cet événement est complet."
            : `Il ne reste que ${remaining} place(s) pour cet événement.`,
          "UNAVAILABLE",
        );
      if (remaining === null) {
        // Sans capacité propre : l'événement consomme la capacité du service.
        const day = await getDayAvailability(date, settings, { partySize: input.partySize, admin: true }, tx);
        const svc = day.services.find((s) => time >= s.firstSeating && time <= s.lastSeating);
        if (!svc || svc.remaining < input.partySize)
          throw new BookingError("Plus assez de places pour cet événement.", "UNAVAILABLE");
      }
    } else {
      await lockDay(tx, date);
      const day = await getDayAvailability(date, settings, { partySize: input.partySize, admin: isAdmin }, tx);
      const svc = serviceForTime(day, time);
      const slot = svc?.slots.find((s) => s.time === time);
      if (!svc || !slot) throw new BookingError(day.closedReason ?? "Cet horaire n'est pas proposé.", "UNAVAILABLE");
      if (!slot.available)
        throw new BookingError(
          slot.remaining > 0
            ? `Il ne reste que ${slot.remaining} place(s) sur ce créneau.`
            : "Ce créneau est complet. Choisissez un autre horaire.",
          "UNAVAILABLE",
        );
      serviceName = svc.name;
    }

    const customer = await upsertCustomer(tx, {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
    });

    const deposit = ctx.skipDeposit ? 0 : computeDeposit(settings, input.partySize, event);
    if (deposit > 0 && !stripeConfigured())
      throw new BookingError(
        "Le paiement en ligne n'est pas encore configuré. Merci de réserver par téléphone.",
        "PAYMENT",
      );

    let status: ReservationStatus;
    if (ctx.status) status = ctx.status;
    else if (deposit > 0) status = "PENDING_PAYMENT";
    else status = settings.booking.autoConfirmWithoutDeposit ? "CONFIRMED" : "PENDING_CONFIRMATION";

    const holdMinutes = Math.min(23 * 60 + 50, Math.max(30, ctx.holdMinutes ?? settings.booking.holdMinutes));
    let reservation: Reservation | undefined;
    for (let attempt = 0; attempt < 5 && !reservation; attempt++) {
      const rows = await tx
        .insert(schema.reservations)
        .values({
          reference: newReference(),
          customerId: customer.id,
          eventId: event?.id ?? null,
          serviceName,
          date,
          time,
          partySize: input.partySize,
          status,
          comment: input.comment?.trim() || null,
          source: ctx.source,
          depositDueCents: deposit,
          holdExpiresAt: status === "PENDING_PAYMENT" ? new Date(Date.now() + holdMinutes * 60_000) : null,
          manageTokenHash: sha256(manageToken),
          termsAcceptedAt: input.termsAccepted ? new Date() : null,
          confirmedAt: status === "CONFIRMED" ? new Date() : null,
        })
        .onConflictDoNothing({ target: schema.reservations.reference })
        .returning();
      reservation = rows[0];
    }
    if (!reservation) throw new Error("Impossible de générer une référence unique.");
    await addHistory(
      tx,
      reservation.id,
      isAdmin ? "ADMIN" : "CUSTOMER",
      "Création",
      { statut: STATUS_LABELS[status], personnes: input.partySize, date, heure: time, acompte: deposit },
      ctx.adminId,
    );
    return { reservation, manageToken, customer };
  });
}

/* --------------------------------- Paiement Stripe -------------------------------- */
export async function startCheckout(reservationId: number, manageToken?: string): Promise<string> {
  const rows = await db
    .select({ r: schema.reservations, c: schema.customers, e: schema.events })
    .from(schema.reservations)
    .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
    .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
    .where(eq(schema.reservations.id, reservationId))
    .limit(1);
  const row = rows[0];
  if (!row) throw new BookingError("Réservation introuvable.", "NOT_FOUND");
  const { r, c, e } = row;
  if (r.status !== "PENDING_PAYMENT" || !r.holdExpiresAt || r.holdExpiresAt.getTime() <= Date.now())
    throw new BookingError("Le délai de paiement de cette réservation est dépassé.", "PAYMENT");

  const stripe = getStripe();

  // Protection contre les doubles paiements : une seule session ouverte à la fois.
  const open = await db
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.reservationId, r.id), inArray(schema.payments.status, ["OPEN", "PAID"])));
  if (open.some((p) => p.status === "PAID")) throw new BookingError("L'acompte a déjà été réglé.", "PAYMENT");
  for (const p of open) {
    const s = await stripe.checkout.sessions.retrieve(p.stripeCheckoutSessionId);
    if (s.status === "open" && s.url) return s.url;
  }

  const minExpiry = Date.now() + 30 * 60_000 + 15_000;
  const expiresAt = Math.ceil(Math.max(r.holdExpiresAt.getTime(), minExpiry) / 1000);
  const label = e
    ? `Acompte – ${e.title} (${formatDay(r.date)})`
    : `Acompte réservation – ${formatDay(r.date)} à ${formatTime(r.time)}`;
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      locale: "fr",
      customer_email: c.email,
      client_reference_id: r.reference,
      expires_at: expiresAt,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: r.depositDueCents,
            product_data: {
              name: label,
              description: `${r.partySize} personne(s) – référence ${r.reference}`,
            },
          },
        },
      ],
      metadata: { reservationId: String(r.id), reference: r.reference },
      payment_intent_data: {
        description: `New George's – ${r.reference}`,
        metadata: { reservationId: String(r.id), reference: r.reference },
      },
      success_url: `${appUrl()}/reservation/confirmation?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: manageToken
        ? `${appUrl()}/reservation/gerer/${manageToken}?paiement=annule`
        : `${appUrl()}/reserver?paiement=annule`,
    },
    { idempotencyKey: `checkout-${r.id}-${open.length}` },
  );
  await db
    .insert(schema.payments)
    .values({
      reservationId: r.id,
      stripeCheckoutSessionId: session.id,
      amountCents: r.depositDueCents,
      status: "OPEN",
    })
    .onConflictDoNothing();
  if (!session.url) throw new BookingError("Stripe n'a pas renvoyé de page de paiement.", "PAYMENT");
  return session.url;
}

/**
 * Paiement confirmé par Stripe (webhook). Idempotent.
 * Retourne les notifications à envoyer après validation de la transaction.
 */
export async function markCheckoutPaid(
  tx: Tx,
  sessionId: string,
  paymentIntentId: string | null,
  amountTotal: number,
): Promise<{ reservationId: number; notify: "CONFIRMED" | "RECEIVED" | "LATE_REFUND" | null } | null> {
  const settings = await getSettings();
  const pay = (
    await tx
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.stripeCheckoutSessionId, sessionId))
      .for("update")
      .limit(1)
  )[0];
  if (!pay) return null;
  if (pay.status === "PAID" || pay.status === "REFUNDED" || pay.status === "PARTIALLY_REFUNDED")
    return { reservationId: pay.reservationId, notify: null };

  await tx
    .update(schema.payments)
    .set({ status: "PAID", stripePaymentIntentId: paymentIntentId, amountCents: amountTotal, updatedAt: new Date() })
    .where(eq(schema.payments.id, pay.id));

  const r = (
    await tx.select().from(schema.reservations).where(eq(schema.reservations.id, pay.reservationId)).for("update")
  )[0]!;
  await lockDay(tx, r.date);
  const paid = r.depositPaidCents + amountTotal;

  if (r.status === "PENDING_PAYMENT" || r.status === "EXPIRED") {
    if (r.status === "EXPIRED") {
      // Paiement arrivé après expiration : on vérifie que les places sont toujours libres.
      let ok: boolean;
      if (r.eventId) {
        const ev = (await tx.select().from(schema.events).where(eq(schema.events.id, r.eventId)))[0];
        const rem = ev ? await eventRemaining(ev, tx, r.id) : 0;
        ok = rem === null || rem >= r.partySize;
      } else {
        const day = await getDayAvailability(
          r.date,
          settings,
          { partySize: r.partySize, excludeReservationId: r.id, admin: true },
          tx,
        );
        ok = Boolean(serviceForTime(day, r.time)?.slots.find((s) => s.time === r.time)?.available);
      }
      if (!ok) {
        await tx
          .update(schema.reservations)
          .set({ depositPaidCents: paid, status: "CANCELLED", cancelledAt: new Date(), updatedAt: new Date() })
          .where(eq(schema.reservations.id, r.id));
        await addHistory(tx, r.id, "SYSTEM", "Paiement reçu après expiration, créneau complet : remboursement automatique");
        return { reservationId: r.id, notify: "LATE_REFUND" };
      }
    }
    const next: ReservationStatus = settings.booking.autoConfirmAfterPayment ? "CONFIRMED" : "PENDING_CONFIRMATION";
    await tx
      .update(schema.reservations)
      .set({
        status: next,
        depositPaidCents: paid,
        holdExpiresAt: null,
        confirmedAt: next === "CONFIRMED" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(schema.reservations.id, r.id));
    await addHistory(tx, r.id, "SYSTEM", "Acompte payé", {
      montant: formatEuros(amountTotal),
      statut: STATUS_LABELS[next],
    });
    return { reservationId: r.id, notify: next === "CONFIRMED" ? "CONFIRMED" : "RECEIVED" };
  }

  // Réservation annulée/refusée entre-temps : on enregistre et on rembourse.
  await tx
    .update(schema.reservations)
    .set({ depositPaidCents: paid, updatedAt: new Date() })
    .where(eq(schema.reservations.id, r.id));
  await addHistory(tx, r.id, "SYSTEM", "Paiement reçu sur une réservation inactive : remboursement automatique");
  return { reservationId: r.id, notify: "LATE_REFUND" };
}

/** Libère les places des paiements expirés (appelé régulièrement et à la volée). */
export async function expireHolds(now = new Date()): Promise<number> {
  const expired = await db
    .update(schema.reservations)
    .set({ status: "EXPIRED", updatedAt: now })
    .where(and(eq(schema.reservations.status, "PENDING_PAYMENT"), lt(schema.reservations.holdExpiresAt, now)))
    .returning({ id: schema.reservations.id });
  for (const r of expired) {
    await addHistory(db, r.id, "SYSTEM", "Délai de paiement dépassé : places libérées");
    if (stripeConfigured()) {
      const open = await db
        .select()
        .from(schema.payments)
        .where(and(eq(schema.payments.reservationId, r.id), eq(schema.payments.status, "OPEN")));
      for (const p of open) {
        try {
          await getStripe().checkout.sessions.expire(p.stripeCheckoutSessionId);
        } catch {
          /* déjà expirée ou payée : le webhook tranchera */
        }
      }
    }
  }
  return expired.length;
}

/* ---------------------------------- Remboursements --------------------------------- */
export async function refundReservation(
  reservationId: number,
  amountCents: number | "ALL",
  opts: { adminId?: number | null; reason?: string },
): Promise<number> {
  const pays = await db
    .select()
    .from(schema.payments)
    .where(
      and(
        eq(schema.payments.reservationId, reservationId),
        inArray(schema.payments.status, ["PAID", "PARTIALLY_REFUNDED"]),
      ),
    );
  let toRefund =
    amountCents === "ALL"
      ? pays.reduce((a, p) => a + p.amountCents - p.refundedCents, 0)
      : amountCents;
  if (toRefund <= 0) return 0;
  const stripe = getStripe();
  let done = 0;
  for (const p of pays) {
    const available = p.amountCents - p.refundedCents;
    const amount = Math.min(available, toRefund);
    if (amount <= 0 || !p.stripePaymentIntentId) continue;
    const refund = await stripe.refunds.create(
      {
        payment_intent: p.stripePaymentIntentId,
        amount,
        metadata: { reservationId: String(reservationId) },
      },
      { idempotencyKey: `refund-${p.id}-${p.refundedCents}-${amount}` },
    );
    await recordRefund(refund.id, p.id, amount, refund.status ?? "pending", opts.reason ?? null, opts.adminId ?? null);
    toRefund -= amount;
    done += amount;
    if (toRefund <= 0) break;
  }
  if (done > 0) {
    await addHistory(db, reservationId, opts.adminId ? "ADMIN" : "SYSTEM", "Remboursement", {
      montant: formatEuros(done),
      motif: opts.reason ?? null,
    }, opts.adminId);
  }
  return done;
}

/** Enregistre ou met à jour un remboursement et recalcule les totaux (idempotent). */
export async function recordRefund(
  stripeRefundId: string,
  paymentId: number,
  amountCents: number,
  status: string,
  reason: string | null,
  adminId: number | null,
) {
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.refunds)
      .values({ stripeRefundId, paymentId, amountCents, status, reason, adminId })
      .onConflictDoUpdate({ target: schema.refunds.stripeRefundId, set: { status, amountCents } });
    const [sum] = await tx
      .select({ total: sql<number>`coalesce(sum(${schema.refunds.amountCents}),0)::int` })
      .from(schema.refunds)
      .where(and(eq(schema.refunds.paymentId, paymentId), inArray(schema.refunds.status, ["succeeded", "pending"])));
    const total = Number(sum?.total ?? 0);
    const [p] = await tx
      .update(schema.payments)
      .set({
        refundedCents: total,
        status: total <= 0 ? "PAID" : undefined,
        updatedAt: new Date(),
      })
      .where(eq(schema.payments.id, paymentId))
      .returning();
    if (!p) return;
    if (total > 0) {
      await tx
        .update(schema.payments)
        .set({ status: total >= p.amountCents ? "REFUNDED" : "PARTIALLY_REFUNDED" })
        .where(eq(schema.payments.id, paymentId));
    }
    const [rsum] = await tx
      .select({ total: sql<number>`coalesce(sum(${schema.payments.refundedCents}),0)::int` })
      .from(schema.payments)
      .where(eq(schema.payments.reservationId, p.reservationId));
    await tx
      .update(schema.reservations)
      .set({ refundedCents: Number(rsum?.total ?? 0), updatedAt: new Date() })
      .where(eq(schema.reservations.id, p.reservationId));
  });
}

/* ------------------------------- Annulation client -------------------------------- */
export function cancellationDeadline(r: Reservation, settings: Settings): Date {
  return new Date(parisToDate(r.date, r.time).getTime() - settings.booking.cancellationDeadlineHours * 3600_000);
}

export async function cancelByCustomer(token: string) {
  const settings = await getSettings();
  const r = (
    await db.select().from(schema.reservations).where(eq(schema.reservations.manageTokenHash, sha256(token))).limit(1)
  )[0];
  if (!r) throw new BookingError("Réservation introuvable.", "NOT_FOUND");
  if (!["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"].includes(r.status))
    throw new BookingError("Cette réservation ne peut plus être annulée en ligne.");
  if (parisToDate(r.date, r.time).getTime() < Date.now())
    throw new BookingError("L'heure de la réservation est passée.");

  const inTime = Date.now() <= cancellationDeadline(r, settings).getTime();
  await db
    .update(schema.reservations)
    .set({ status: "CANCELLED", cancelledAt: new Date(), cancellationRequestedAt: new Date(), holdExpiresAt: null, updatedAt: new Date() })
    .where(eq(schema.reservations.id, r.id));
  await addHistory(db, r.id, "CUSTOMER", "Annulation par le client", {
    dansLesDelais: inTime,
  });
  let refunded = 0;
  if (r.depositPaidCents > 0 && inTime && settings.booking.autoRefundOnTimelyCancellation && stripeConfigured()) {
    try {
      refunded = await refundReservation(r.id, "ALL", { reason: "Annulation client dans les délais" });
    } catch (e) {
      console.error("[refund] échec du remboursement automatique", e);
      await addHistory(db, r.id, "SYSTEM", "Échec du remboursement automatique : à traiter manuellement");
    }
  }
  await notifyReservation(r.id, "CANCELLED", { refundedCents: refunded });
  return { inTime, refunded };
}

/* ------------------------------ Modifications admin ------------------------------- */
export async function adminUpdateReservation(
  id: number,
  changes: { date?: string; time?: string; partySize?: number; comment?: string | null; internalNote?: string | null },
  adminId: number,
) {
  const settings = await getSettings();
  return db.transaction(async (tx) => {
    const r = (await tx.select().from(schema.reservations).where(eq(schema.reservations.id, id)).for("update"))[0];
    if (!r) throw new BookingError("Réservation introuvable.", "NOT_FOUND");
    const date = changes.date ?? r.date;
    const time = changes.time ?? r.time;
    const partySize = changes.partySize ?? r.partySize;
    const moved = date !== r.date || time !== r.time || partySize !== r.partySize;
    let serviceName = r.serviceName;
    const occupying = ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"].includes(r.status);

    if (moved && occupying) {
      await lockDay(tx, date);
      if (r.eventId && date === r.date) {
        const ev = (await tx.select().from(schema.events).where(eq(schema.events.id, r.eventId)))[0];
        const rem = ev ? await eventRemaining(ev, tx, r.id) : null;
        if (rem !== null && rem < partySize)
          throw new BookingError(`Capacité de l'événement insuffisante (${rem} place(s) restante(s)).`, "UNAVAILABLE");
      } else {
        const day = await getDayAvailability(date, settings, { partySize, excludeReservationId: r.id, admin: true }, tx);
        const svc = serviceForTime(day, time);
        const slot = svc?.slots.find((s) => s.time === time);
        if (!svc || !slot) throw new BookingError(day.closedReason ?? "Horaire non proposé ce jour-là.", "UNAVAILABLE");
        if (!slot.available)
          throw new BookingError(`Capacité insuffisante : ${slot.remaining} place(s) restante(s) sur ce créneau.`, "UNAVAILABLE");
        serviceName = svc.name;
      }
    }
    const diff: Record<string, unknown> = {};
    if (date !== r.date) diff.date = [r.date, date];
    if (time !== r.time) diff.heure = [r.time, time];
    if (partySize !== r.partySize) diff.personnes = [r.partySize, partySize];
    if (changes.comment !== undefined && changes.comment !== r.comment) diff.commentaire = [r.comment, changes.comment];
    if (changes.internalNote !== undefined && changes.internalNote !== r.internalNote) diff.noteInterne = true;
    if (Object.keys(diff).length === 0) return { changed: false, moved: false };
    await tx
      .update(schema.reservations)
      .set({
        date,
        time,
        partySize,
        serviceName: r.eventId && date !== r.date ? serviceName : serviceName,
        eventId: r.eventId && date !== r.date ? null : r.eventId,
        comment: changes.comment !== undefined ? changes.comment : r.comment,
        internalNote: changes.internalNote !== undefined ? changes.internalNote : r.internalNote,
        updatedAt: new Date(),
      })
      .where(eq(schema.reservations.id, id));
    await addHistory(tx, id, "ADMIN", "Modification", diff, adminId);
    return { changed: true, moved };
  });
}

const TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  PENDING_PAYMENT: ["CANCELLED", "REFUSED", "CONFIRMED"],
  PENDING_CONFIRMATION: ["CONFIRMED", "REFUSED", "CANCELLED"],
  CONFIRMED: ["CANCELLED", "COMPLETED", "NO_SHOW"],
  CANCELLED: [],
  REFUSED: [],
  COMPLETED: ["NO_SHOW"],
  NO_SHOW: ["COMPLETED"],
  EXPIRED: [],
};
export const allowedTransitions = (s: ReservationStatus) => TRANSITIONS[s];

export async function adminSetStatus(id: number, status: ReservationStatus, adminId: number, reason?: string) {
  const r = (await db.select().from(schema.reservations).where(eq(schema.reservations.id, id)))[0];
  if (!r) throw new BookingError("Réservation introuvable.", "NOT_FOUND");
  if (!TRANSITIONS[r.status].includes(status))
    throw new BookingError(`Impossible de passer de « ${STATUS_LABELS[r.status]} » à « ${STATUS_LABELS[status]} ».`);
  await db
    .update(schema.reservations)
    .set({
      status,
      holdExpiresAt: null,
      confirmedAt: status === "CONFIRMED" ? new Date() : r.confirmedAt,
      cancelledAt: status === "CANCELLED" || status === "REFUSED" ? new Date() : r.cancelledAt,
      updatedAt: new Date(),
    })
    .where(eq(schema.reservations.id, id));
  await addHistory(db, id, "ADMIN", `Statut : ${STATUS_LABELS[status]}`, reason ? { motif: reason } : null, adminId);
  if (status === "CONFIRMED" || status === "CANCELLED" || status === "REFUSED") {
    await notifyReservation(id, status, { reason });
  }
}

/**
 * Le lien de gestion n'est jamais stocké en clair : pour l'envoyer à nouveau
 * (après paiement, modification…), on en génère un nouveau, l'ancien devient invalide.
 */
export async function rotateManageToken(reservationId: number): Promise<string> {
  const token = randomToken(32);
  await db
    .update(schema.reservations)
    .set({ manageTokenHash: sha256(token) })
    .where(eq(schema.reservations.id, reservationId));
  return token;
}

/* ---------------------------------- Notifications ---------------------------------- */
type NotifyKind = "RECEIVED" | "CONFIRMED" | "MODIFIED" | "CANCELLED" | "REFUSED" | "LATE_REFUND";

export async function notifyReservation(
  reservationId: number,
  kind: NotifyKind,
  extra: { manageToken?: string; reason?: string; refundedCents?: number } = {},
) {
  const settings = await getSettings();
  const row = (
    await db
      .select({ r: schema.reservations, c: schema.customers, e: schema.events })
      .from(schema.reservations)
      .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
      .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
      .where(eq(schema.reservations.id, reservationId))
  )[0];
  if (!row) return;
  const { r, c, e } = row;
  const blocks = [
    { label: "Référence", value: r.reference },
    ...(e ? [{ label: "Événement", value: e.title }] : []),
    { label: "Date", value: formatDay(r.date) },
    { label: "Heure", value: formatTime(r.time) },
    { label: "Personnes", value: String(r.partySize) },
    { label: "Nom", value: `${c.firstName} ${c.lastName}` },
  ];
  if (r.depositPaidCents > 0) {
    blocks.push({ label: "Acompte payé", value: formatEuros(r.depositPaidCents) });
    if (settings.deposit.deductedFromBill)
      blocks.push({ label: "Solde", value: "Réglé sur place, acompte déduit de l'addition" });
  }
  if (r.refundedCents > 0 || extra.refundedCents)
    blocks.push({ label: "Remboursé", value: formatEuros(Math.max(r.refundedCents, extra.refundedCents ?? 0)) });

  const manage = extra.manageToken ? `${appUrl()}/reservation/gerer/${extra.manageToken}` : null;
  const contactLine = [settings.contact.phone && `Téléphone : ${settings.contact.phone}`, `${settings.contact.address}, ${settings.contact.postalCode} ${settings.contact.city}`]
    .filter(Boolean)
    .join(" – ");

  const texts: Record<NotifyKind, { subject: string; title: string; intro: string }> = {
    RECEIVED: {
      subject: `Demande de réservation reçue – ${r.reference}`,
      title: "Nous avons bien reçu votre demande",
      intro: "Votre demande est en attente de confirmation par le restaurant. Vous recevrez un e-mail dès qu'elle sera validée.",
    },
    CONFIRMED: {
      subject: `Réservation confirmée – ${r.reference}`,
      title: "Votre table est réservée",
      intro: "Votre réservation est confirmée. Nous avons hâte de vous accueillir.",
    },
    MODIFIED: {
      subject: `Réservation modifiée – ${r.reference}`,
      title: "Votre réservation a été modifiée",
      intro: "Voici le détail à jour de votre réservation.",
    },
    CANCELLED: {
      subject: `Réservation annulée – ${r.reference}`,
      title: "Votre réservation est annulée",
      intro: extra.reason ? `Motif : ${extra.reason}` : "Votre réservation a bien été annulée.",
    },
    REFUSED: {
      subject: `Réservation non retenue – ${r.reference}`,
      title: "Nous ne pouvons pas accepter votre réservation",
      intro: extra.reason
        ? `Motif : ${extra.reason}`
        : "Nous sommes désolés, le restaurant ne peut pas honorer cette demande. Tout acompte versé vous sera remboursé.",
    },
    LATE_REFUND: {
      subject: `Paiement remboursé – ${r.reference}`,
      title: "Votre paiement a été remboursé",
      intro: "Votre paiement est arrivé après l'expiration du délai et le créneau n'est plus disponible. L'acompte vous est intégralement remboursé.",
    },
  };
  const t = texts[kind];
  const paras: string[] = [];
  if (kind === "CONFIRMED" || kind === "RECEIVED" || kind === "MODIFIED") {
    if (settings.texts.bookingNote) paras.push(settings.texts.bookingNote);
    paras.push(...settings.texts.cancellationPolicy.split("\n").filter(Boolean));
  }
  paras.push(contactLine);

  if (settings.notifications.sendCustomerEmails) {
    const mail = renderMail({
      title: t.title,
      intro: t.intro,
      blocks,
      paragraphs: paras,
      button: manage ? { label: "Voir ou annuler ma réservation", url: manage } : undefined,
    });
    await sendMail({ to: c.email, subject: t.subject, template: kind, reservationId: r.id, ...mail });
  }
  const restaurantTo = settings.notifications.restaurantEmail || process.env.RESTAURANT_NOTIFICATION_EMAIL;
  if (restaurantTo && (kind === "CONFIRMED" || kind === "RECEIVED" || kind === "CANCELLED" || kind === "LATE_REFUND")) {
    const mail = renderMail({
      title: `${t.subject}`,
      intro: `${c.firstName} ${c.lastName} – ${c.phone} – ${c.email}`,
      blocks: [...blocks, ...(r.comment ? [{ label: "Demande", value: r.comment }] : [])],
      button: { label: "Ouvrir dans l'administration", url: `${appUrl()}/administration/reservations/${r.id}` },
    });
    await sendMail({ to: restaurantTo, subject: `[Restaurant] ${t.subject}`, template: `STAFF_${kind}`, reservationId: r.id, ...mail });
  }
}
