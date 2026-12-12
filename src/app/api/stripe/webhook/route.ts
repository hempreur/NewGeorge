import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getStripe } from "@/lib/stripe";
import {
  addHistory,
  markCheckoutPaid,
  notifyReservation,
  recordRefund,
  refundReservation,
  rotateManageToken,
} from "@/lib/reservations";

export const dynamic = "force-dynamic";

/**
 * Webhook Stripe : seule source de vérité pour valider un paiement.
 * - signature vérifiée avec STRIPE_WEBHOOK_SECRET ;
 * - chaque événement n'est traité qu'une fois (table stripe_events) ;
 * - en cas d'erreur, on renvoie 500 pour que Stripe réessaie.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook non configuré" }, { status: 500 });
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Signature absente" }, { status: 400 });
  const raw = await req.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(raw, sig, secret);
  } catch {
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }

  const after: Array<() => Promise<unknown>> = [];
  try {
    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(schema.stripeEvents)
        .values({ id: event.id, type: event.type })
        .onConflictDoNothing()
        .returning();
      if (inserted.length === 0) return; // déjà traité

      switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
          const s = event.data.object as Stripe.Checkout.Session;
          if (s.payment_status !== "paid") break; // paiement différé : on attend async_payment_succeeded
          const pi = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null);
          const res = await markCheckoutPaid(tx, s.id, pi, s.amount_total ?? 0);
          if (!res?.notify) break;
          const id = res.reservationId;
          if (res.notify === "LATE_REFUND") {
            after.push(async () => {
              await refundReservation(id, "ALL", { reason: "Paiement reçu hors délai" });
              await notifyReservation(id, "LATE_REFUND");
            });
          } else {
            const kind = res.notify;
            after.push(async () => notifyReservation(id, kind, { manageToken: await rotateManageToken(id) }));
          }
          break;
        }
        case "checkout.session.async_payment_failed": {
          const s = event.data.object as Stripe.Checkout.Session;
          const [p] = await tx
            .update(schema.payments)
            .set({ status: "FAILED", updatedAt: new Date() })
            .where(eq(schema.payments.stripeCheckoutSessionId, s.id))
            .returning();
          if (p) await addHistory(tx, p.reservationId, "SYSTEM", "Paiement refusé par la banque");
          break;
        }
        case "checkout.session.expired": {
          const s = event.data.object as Stripe.Checkout.Session;
          const [p] = await tx
            .update(schema.payments)
            .set({ status: "EXPIRED", updatedAt: new Date() })
            .where(and(eq(schema.payments.stripeCheckoutSessionId, s.id), eq(schema.payments.status, "OPEN")))
            .returning();
          if (p) {
            const upd = await tx
              .update(schema.reservations)
              .set({ status: "EXPIRED", updatedAt: new Date() })
              .where(and(eq(schema.reservations.id, p.reservationId), eq(schema.reservations.status, "PENDING_PAYMENT")))
              .returning();
            if (upd.length) await addHistory(tx, p.reservationId, "SYSTEM", "Session de paiement expirée : places libérées");
          }
          break;
        }
        case "payment_intent.payment_failed": {
          const pi = event.data.object as Stripe.PaymentIntent;
          const rid = Number(pi.metadata?.reservationId);
          if (rid)
            await addHistory(tx, rid, "SYSTEM", "Tentative de paiement échouée", {
              motif: pi.last_payment_error?.message ?? null,
            });
          break;
        }
        case "refund.created":
        case "refund.updated":
        case "refund.failed": {
          const r = event.data.object as Stripe.Refund;
          const pi = typeof r.payment_intent === "string" ? r.payment_intent : r.payment_intent?.id;
          if (!pi) break;
          const p = (
            await tx.select().from(schema.payments).where(eq(schema.payments.stripePaymentIntentId, pi)).limit(1)
          )[0];
          if (p) {
            const status = event.type === "refund.failed" ? "failed" : (r.status ?? "pending");
            after.push(() => recordRefund(r.id, p.id, r.amount, status, r.reason ?? null, null));
          }
          break;
        }
        default:
          break;
      }
    });
  } catch (e) {
    console.error("[stripe webhook]", event.type, e);
    return NextResponse.json({ error: "Erreur de traitement" }, { status: 500 });
  }
  for (const job of after) {
    try {
      await job();
    } catch (e) {
      console.error("[stripe webhook] tâche post-traitement", e);
    }
  }
  return NextResponse.json({ received: true });
}
