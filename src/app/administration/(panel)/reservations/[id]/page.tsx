import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { allowedTransitions, STATUS_LABELS } from "@/lib/reservations";
import { formatDateTime, formatDay, formatEuros, formatTime } from "@/lib/time";
import { stripeConfigured, stripeMode } from "@/lib/stripe";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Check, Field, PageTitle, Panel, StatusBadge, TextArea } from "@/components/admin/ui";
import { refundAction, resendAction, setStatusAction, updateReservationAction } from "../actions";

export const metadata = { title: "Réservation" };

const ACTION_LABEL: Record<string, { label: string; cls: string; confirm?: string }> = {
  CONFIRMED: { label: "Confirmer", cls: "btn-gold" },
  REFUSED: { label: "Refuser", cls: "btn border border-[#a0503f] text-[#f0a090]", confirm: "Refuser cette réservation ? Le client sera prévenu et tout acompte remboursé." },
  CANCELLED: { label: "Annuler", cls: "btn border border-[#7a5a5a] text-[#c9a3a3]", confirm: "Annuler cette réservation ? Le client sera prévenu par e-mail." },
  COMPLETED: { label: "Marquer terminée", cls: "btn-outline" },
  NO_SHOW: { label: "Client absent", cls: "btn-outline" },
};

const PAY_LABEL: Record<string, string> = {
  OPEN: "En cours",
  PAID: "Payé",
  FAILED: "Échoué",
  EXPIRED: "Expiré",
  REFUNDED: "Remboursé",
  PARTIALLY_REFUNDED: "Partiellement remboursé",
};

export default async function ReservationDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const admin = await requireAdmin();
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!Number.isInteger(id)) notFound();
  const row = (
    await db
      .select({ r: schema.reservations, c: schema.customers, e: schema.events })
      .from(schema.reservations)
      .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
      .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
      .where(eq(schema.reservations.id, id))
  )[0];
  if (!row) notFound();
  const { r, c, e } = row;
  const [history, payments, refunds, [others], emails] = await Promise.all([
    db
      .select({ h: schema.reservationHistory, a: schema.adminUsers.username })
      .from(schema.reservationHistory)
      .leftJoin(schema.adminUsers, eq(schema.adminUsers.id, schema.reservationHistory.adminId))
      .where(eq(schema.reservationHistory.reservationId, id))
      .orderBy(desc(schema.reservationHistory.createdAt)),
    db.select().from(schema.payments).where(eq(schema.payments.reservationId, id)).orderBy(desc(schema.payments.createdAt)),
    db
      .select({ f: schema.refunds })
      .from(schema.refunds)
      .innerJoin(schema.payments, eq(schema.payments.id, schema.refunds.paymentId))
      .where(eq(schema.payments.reservationId, id)),
    db.select({ n: count() }).from(schema.reservations).where(and(eq(schema.reservations.customerId, c.id), ne(schema.reservations.id, id))),
    db.select().from(schema.emailLog).where(eq(schema.emailLog.reservationId, id)).orderBy(desc(schema.emailLog.createdAt)).limit(10),
  ]);
  const refundable = r.depositPaidCents - r.refundedCents;
  const transitions = allowedTransitions(r.status);
  const dashboardBase = stripeMode() === "test" ? "https://dashboard.stripe.com/test" : "https://dashboard.stripe.com";

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/administration/reservations" className="text-cendre hover:text-or-clair">Réservations</Link></p>
      <PageTitle actions={<StatusBadge status={r.status} />}>
        <span className="font-mono text-3xl text-or-clair sm:text-4xl">{r.reference}</span>
      </PageTitle>
      {sp.cree && <p role="status" className="mb-6 text-or-clair">Réservation enregistrée.</p>}

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Panel title="Détails">
            <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-[15px]">
              <dt className="text-cendre">Date</dt><dd className="first-letter:uppercase">{formatDay(r.date)}</dd>
              <dt className="text-cendre">Heure</dt><dd>{formatTime(r.time)}{r.serviceName ? ` (service ${r.serviceName})` : ""}</dd>
              {e && (<><dt className="text-cendre">Événement</dt><dd><Link href={`/administration/evenements/${e.id}`} className="text-or-clair hover:underline">{e.title}</Link></dd></>)}
              <dt className="text-cendre">Personnes</dt><dd>{r.partySize}</dd>
              <dt className="text-cendre">Acompte</dt>
              <dd>
                {r.depositDueCents ? `${formatEuros(r.depositDueCents)} demandé, ${formatEuros(r.depositPaidCents)} payé` : "Aucun"}
                {r.refundedCents > 0 && `, ${formatEuros(r.refundedCents)} remboursé`}
              </dd>
              {r.holdExpiresAt && r.status === "PENDING_PAYMENT" && (<><dt className="text-cendre">Places bloquées jusqu&apos;au</dt><dd>{formatDateTime(r.holdExpiresAt)}</dd></>)}
              <dt className="text-cendre">Origine</dt><dd>{r.source === "ADMIN" ? "Saisie dans l'administration" : "Site internet"}</dd>
              <dt className="text-cendre">Créée le</dt><dd>{formatDateTime(r.createdAt)}</dd>
              {r.termsAcceptedAt && (<><dt className="text-cendre">Conditions acceptées</dt><dd>{formatDateTime(r.termsAcceptedAt)}</dd></>)}
              {r.comment && (<><dt className="text-cendre">Demande</dt><dd className="whitespace-pre-line">{r.comment}</dd></>)}
              {r.internalNote && (<><dt className="text-cendre">Note interne</dt><dd className="whitespace-pre-line">{r.internalNote}</dd></>)}
            </dl>
          </Panel>

          {transitions.length > 0 && (
            <Panel title="Changer le statut">
              <div className="flex flex-wrap gap-3">
                {transitions.map((t) => {
                  const a = ACTION_LABEL[t]!;
                  return (
                    <ActionForm key={t} action={setStatusAction} confirm={a.confirm}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={t} />
                      {(t === "CANCELLED" || t === "REFUSED") && <input type="hidden" name="refund" value={t === "CANCELLED" && r.depositPaidCents > 0 ? "" : "on"} />}
                      <Submit className={a.cls} pending="…">{a.label}</Submit>
                    </ActionForm>
                  );
                })}
              </div>
              {transitions.includes("CANCELLED") && r.depositPaidCents > 0 && (
                <ActionForm action={setStatusAction} className="mt-5 border-t border-anthracite-line pt-4" confirm="Annuler la réservation et rembourser l'acompte ?">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="status" value="CANCELLED" />
                  <input type="hidden" name="refund" value="on" />
                  <Field label="Motif communiqué au client (facultatif)" name="reason" />
                  <div className="mt-3"><Submit className="btn-outline" pending="…">Annuler et rembourser l&apos;acompte</Submit></div>
                </ActionForm>
              )}
            </Panel>
          )}

          <Panel title="Modifier">
            <ActionForm action={updateReservationAction} className="space-y-4">
              <input type="hidden" name="id" value={r.id} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Date" name="date" type="date" defaultValue={r.date} required />
                <Field label="Heure" name="time" type="time" step={300} defaultValue={r.time} required />
                <Field label="Personnes" name="partySize" type="number" min={1} max={500} defaultValue={r.partySize} required />
              </div>
              <TextArea label="Demande du client" name="comment" rows={2} defaultValue={r.comment} />
              <TextArea label="Note interne" name="internalNote" rows={2} defaultValue={r.internalNote} />
              <Check name="notify" label="Prévenir le client par e-mail si la date, l'heure ou le nombre de personnes change" defaultChecked />
              <Submit>Enregistrer les modifications</Submit>
            </ActionForm>
          </Panel>

          <Panel title="Historique">
            <ol className="space-y-3 text-sm">
              {history.map(({ h, a }) => (
                <li key={h.id} className="border-l border-or/40 pl-4">
                  <p>
                    <span className="text-creme">{h.action}</span>{" "}
                    <span className="text-cendre">– {formatDateTime(h.createdAt)}, {h.actor === "ADMIN" ? (a ?? "administration") : h.actor === "CUSTOMER" ? "client" : "système"}</span>
                  </p>
                  {h.changes != null && (
                    <p className="text-xs text-cendre">
                      {Object.entries(h.changes as Record<string, unknown>)
                        .map(([k, v]) => `${k} : ${Array.isArray(v) ? `${v[0] ?? "–"} → ${v[1] ?? "–"}` : String(v)}`)
                        .join(" · ")}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Client">
            <p className="text-lg">{c.firstName} {c.lastName}</p>
            <p className="mt-1"><a href={`tel:${c.phone.replace(/\s/g, "")}`} className="text-or-clair">{c.phone}</a></p>
            <p><a href={`mailto:${c.email}`} className="text-creme-dim hover:text-or-clair">{c.email}</a></p>
            <p className="mt-2 text-sm text-cendre">{Number(others?.n ?? 0)} autre(s) réservation(s)</p>
            <Link href={`/administration/clients/${c.id}`} className="mt-3 inline-block text-sm text-or-clair hover:underline">Fiche client</Link>
            <ActionForm action={resendAction} className="mt-4 border-t border-anthracite-line pt-4">
              <input type="hidden" name="id" value={r.id} />
              <Submit className="btn-outline" pending="Envoi…">Renvoyer l&apos;e-mail au client</Submit>
            </ActionForm>
          </Panel>

          <Panel title="Paiements">
            {payments.length === 0 ? (
              <p className="text-sm text-cendre">Aucun paiement.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="border-b border-anthracite-line pb-3">
                    <p className="flex justify-between"><span>{formatEuros(p.amountCents)}</span><span>{PAY_LABEL[p.status]}</span></p>
                    <p className="text-xs text-cendre">{formatDateTime(p.createdAt)}{p.refundedCents ? ` · remboursé ${formatEuros(p.refundedCents)}` : ""}</p>
                    {p.stripePaymentIntentId && (
                      <a href={`${dashboardBase}/payments/${p.stripePaymentIntentId}`} target="_blank" rel="noopener noreferrer" className="text-xs text-or-clair hover:underline">Voir dans Stripe</a>
                    )}
                  </li>
                ))}
                {refunds.map(({ f }) => (
                  <li key={f.id} className="text-xs text-cendre">Remboursement {formatEuros(f.amountCents)} – {f.status} – {formatDateTime(f.createdAt)}{f.reason ? ` – ${f.reason}` : ""}</li>
                ))}
              </ul>
            )}
            {refundable > 0 && stripeConfigured() && admin.role === "OWNER" && (
              <ActionForm action={refundAction} className="mt-4 space-y-3 border-t border-anthracite-line pt-4" confirm="Confirmer le remboursement ? Cette opération est irréversible.">
                <input type="hidden" name="id" value={r.id} />
                <p className="text-sm">Remboursable : {formatEuros(refundable)}</p>
                <Field label="Montant à rembourser (€)" name="amount" inputMode="decimal" placeholder="10,00" />
                <Check name="all" label="Rembourser la totalité" />
                <Field label="Motif (interne)" name="reason" />
                <Submit className="btn-outline" pending="Remboursement…">Rembourser</Submit>
              </ActionForm>
            )}
            {refundable > 0 && admin.role !== "OWNER" && <p className="mt-3 text-xs text-cendre">Les remboursements sont réservés au compte propriétaire.</p>}
          </Panel>

          <Panel title="E-mails envoyés">
            {emails.length === 0 ? (
              <p className="text-sm text-cendre">Aucun e-mail.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {emails.map((m) => (
                  <li key={m.id} className="flex justify-between gap-3">
                    <span className="truncate">{m.subject}</span>
                    <span className={m.status === "SENT" ? "text-[#9fd3a9]" : "text-[#f0a090]"}>{m.status === "SENT" ? "envoyé" : m.status === "SKIPPED" ? "non envoyé (SMTP)" : "échec"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <p className="text-xs text-cendre">Statut actuel : {STATUS_LABELS[r.status]}</p>
        </div>
      </div>
    </>
  );
}
