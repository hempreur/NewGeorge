import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cancellationDeadline, expireHolds, STATUS_LABELS } from "@/lib/reservations";
import { getSettings } from "@/lib/settings";
import { sha256 } from "@/lib/security";
import { formatDateTime, formatEuros, parisToDate } from "@/lib/time";
import { ReservationSummary } from "@/components/site/ReservationSummary";
import { ManageActions } from "@/components/site/ManageActions";

export const metadata: Metadata = { title: "Ma réservation", robots: { index: false, follow: false } };

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ nouvelle?: string; paiement?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  await expireHolds();
  const row =
    token.length <= 100
      ? (
          await db
            .select({ r: schema.reservations, e: schema.events })
            .from(schema.reservations)
            .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
            .where(eq(schema.reservations.manageTokenHash, sha256(token)))
            .limit(1)
        )[0]
      : undefined;
  if (!row)
    return (
      <div className="section max-w-2xl py-24">
        <h1 className="text-5xl">Lien invalide</h1>
        <p className="mt-4 text-creme-dim">
          Ce lien n&apos;est pas ou plus valide. Utilisez le lien du dernier e-mail reçu, ou contactez le restaurant.
        </p>
      </div>
    );
  const { r, e } = row;
  const s = await getSettings();
  const deadline = cancellationDeadline(r, s);
  const future = parisToDate(r.date, r.time).getTime() > Date.now();
  const cancellable = future && ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"].includes(r.status);
  const inTime = Date.now() <= deadline.getTime();
  const willRefund = r.depositPaidCents > 0 && inTime && s.booking.autoRefundOnTimelyCancellation;
  const payable = r.status === "PENDING_PAYMENT" && r.holdExpiresAt && r.holdExpiresAt.getTime() > Date.now();

  return (
    <div className="section max-w-2xl py-20">
      <h1 className="text-5xl sm:text-6xl">Ma réservation</h1>
      {sp.nouvelle && (
        <p role="status" className="mt-5 text-lg text-creme-dim">
          {r.status === "CONFIRMED"
            ? "Votre réservation est confirmée. Un e-mail récapitulatif vous a été envoyé."
            : "Votre demande est enregistrée. Le restaurant va la valider ; vous recevrez un e-mail de confirmation."}{" "}
          Conservez ce lien pour consulter ou annuler votre réservation.
        </p>
      )}
      {sp.paiement === "erreur" && (
        <p role="alert" className="mt-5 text-or-clair">Le paiement n&apos;a pas pu être lancé. Réessayez ci-dessous.</p>
      )}
      {sp.paiement === "annule" && r.status === "PENDING_PAYMENT" && (
        <p role="status" className="mt-5 text-creme-dim">Le paiement a été interrompu. Votre réservation n&apos;est pas encore validée.</p>
      )}
      <div className="mt-10">
        <ReservationSummary r={r} eventTitle={e?.title} statusLabel={STATUS_LABELS[r.status]} />
      </div>
      {payable && (
        <p className="mt-6 text-sm text-creme-dim">
          Réglez l&apos;acompte de {formatEuros(r.depositDueCents)} avant le {formatDateTime(r.holdExpiresAt!)} pour valider la réservation. Passé ce délai, les places sont libérées.
        </p>
      )}
      <ManageActions
        token={token}
        payable={Boolean(payable)}
        cancellable={cancellable}
        cancelText={
          r.depositPaidCents > 0
            ? willRefund
              ? `Annulation possible avec remboursement intégral de l'acompte jusqu'au ${formatDateTime(deadline)}.`
              : `Le délai de remboursement (${s.booking.cancellationDeadlineHours} h avant la réservation) est dépassé : l'acompte restera acquis au restaurant.`
            : "Vous pouvez annuler gratuitement."
        }
      />
    </div>
  );
}
