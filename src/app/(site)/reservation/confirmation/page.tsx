import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { STATUS_LABELS } from "@/lib/reservations";
import { getSettings } from "@/lib/settings";
import { ReservationSummary } from "@/components/site/ReservationSummary";

export const metadata: Metadata = { title: "Confirmation", robots: { index: false } };

export default async function ConfirmationPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const row =
    session_id && /^cs_[A-Za-z0-9_]{10,200}$/.test(session_id)
      ? (
          await db
            .select({ p: schema.payments, r: schema.reservations, e: schema.events })
            .from(schema.payments)
            .innerJoin(schema.reservations, eq(schema.reservations.id, schema.payments.reservationId))
            .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
            .where(eq(schema.payments.stripeCheckoutSessionId, session_id))
            .limit(1)
        )[0]
      : undefined;
  if (!row)
    return (
      <div className="section max-w-2xl py-24">
        <h1 className="text-5xl">Réservation introuvable</h1>
        <p className="mt-4 text-creme-dim">Ce lien de confirmation n&apos;est pas valide. Consultez l&apos;e-mail reçu ou contactez le restaurant.</p>
      </div>
    );
  const { r, e, p } = row;
  const s = await getSettings();
  const waiting = r.status === "PENDING_PAYMENT" && p.status === "OPEN";
  const ok = r.status === "CONFIRMED" || r.status === "PENDING_CONFIRMATION";
  return (
    <div className="section max-w-2xl py-20">
      {waiting && <meta httpEquiv="refresh" content="4" />}
      <h1 className="text-5xl sm:text-6xl">
        {waiting ? "Paiement en cours de validation" : r.status === "CONFIRMED" ? "Votre table est réservée" : ok ? "Demande enregistrée" : "Réservation non validée"}
      </h1>
      <p className="mt-5 text-lg text-creme-dim" role="status">
        {waiting
          ? "Nous attendons la confirmation de votre banque. Cette page se met à jour automatiquement."
          : r.status === "CONFIRMED"
            ? "Votre acompte a bien été reçu. Un e-mail récapitulatif vous a été envoyé, avec un lien pour consulter ou annuler votre réservation."
            : r.status === "PENDING_CONFIRMATION"
              ? "Votre acompte a bien été reçu. Le restaurant va valider votre réservation ; vous recevrez un e-mail de confirmation."
              : "Cette réservation n'est pas active. Si un montant a été débité, il vous est remboursé automatiquement."}
      </p>
      <div className="mt-10">
        <ReservationSummary
          r={r}
          eventTitle={e?.title}
          statusLabel={STATUS_LABELS[r.status]}
          balanceNote={ok && s.deposit.deductedFromBill ? "Réglé sur place, acompte déduit de l'addition" : undefined}
        />
      </div>
      <Link href="/" className="btn-outline mt-10">Retour à l&apos;accueil</Link>
    </div>
  );
}
