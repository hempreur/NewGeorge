import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDay, formatEuros, formatTime, formatDateTime } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Field, PageTitle, Panel, StatusBadge, TextArea } from "@/components/admin/ui";
import { anonymizeCustomerAction, updateCustomerAction } from "../actions";

export const metadata = { title: "Client" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const id = Number((await params).id);
  const c = Number.isInteger(id) ? (await db.select().from(schema.customers).where(eq(schema.customers.id, id)))[0] : undefined;
  if (!c) notFound();
  const res = await db
    .select({ r: schema.reservations, e: schema.events })
    .from(schema.reservations)
    .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
    .where(eq(schema.reservations.customerId, id))
    .orderBy(desc(schema.reservations.date));
  const real = res.filter((x) => x.r.status !== "EXPIRED");
  const deposits = real.reduce((a, x) => a + x.r.depositPaidCents, 0);
  const refunded = real.reduce((a, x) => a + x.r.refundedCents, 0);
  const cancels = real.filter((x) => ["CANCELLED", "NO_SHOW"].includes(x.r.status)).length;
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/administration/clients" className="text-cendre hover:text-or-clair">Clients</Link></p>
      <PageTitle>{c.anonymizedAt ? "Client anonymisé" : `${c.firstName} ${c.lastName}`}</PageTitle>
      <div className="grid gap-8 xl:grid-cols-[1fr_1.2fr]">
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="border border-anthracite-line p-4"><p className="font-display text-3xl">{real.length}</p><p className="text-xs text-cendre">réservations</p></div>
            <div className="border border-anthracite-line p-4"><p className="font-display text-3xl">{cancels}</p><p className="text-xs text-cendre">annulations / absences</p></div>
            <div className="border border-anthracite-line p-4"><p className="font-display text-3xl">{formatEuros(deposits - refunded)}</p><p className="text-xs text-cendre">acomptes nets</p></div>
          </div>
          {!c.anonymizedAt && (
            <Panel title="Coordonnées">
              <ActionForm action={updateCustomerAction} className="space-y-4">
                <input type="hidden" name="id" value={c.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Prénom" name="firstName" defaultValue={c.firstName} required />
                  <Field label="Nom" name="lastName" defaultValue={c.lastName} required />
                  <Field label="Téléphone" name="phone" defaultValue={c.phone} required />
                  <Field label="E-mail" name="email" type="email" defaultValue={c.email} required />
                </div>
                <TextArea label="Notes internes (préférences, allergies signalées…)" name="notes" defaultValue={c.notes} rows={3} />
                <Submit>Enregistrer</Submit>
              </ActionForm>
            </Panel>
          )}
          <Panel title="Données personnelles (RGPD)">
            <p className="mb-3 text-sm text-cendre">Client depuis le {formatDateTime(c.createdAt)}.</p>
            {!c.anonymizedAt && (
              <div className="flex flex-wrap gap-3">
                <a href={`/administration/clients/${c.id}/export`} className="btn-outline">Exporter ses données</a>
                {admin.role === "OWNER" && (
                  <ActionForm action={anonymizeCustomerAction} confirm="Effacer définitivement les données personnelles de ce client ? Cette action est irréversible.">
                    <input type="hidden" name="id" value={c.id} />
                    <Submit className="btn border border-[#a0503f] text-[#f0a090]" pending="…">Effacer ses données</Submit>
                  </ActionForm>
                )}
              </div>
            )}
          </Panel>
        </div>
        <Panel title="Historique des réservations">
          <ul className="divide-y divide-anthracite-line">
            {res.map(({ r, e }) => (
              <li key={r.id}>
                <Link href={`/administration/reservations/${r.id}`} className="flex min-h-12 items-center gap-3 py-2 hover:bg-anthracite-light/40">
                  <span className="w-44 shrink-0 text-sm first-letter:uppercase">{formatDay(r.date).replace(/ \d{4}$/, "")} {r.date.slice(0, 4)}, {formatTime(r.time)}</span>
                  <span className="flex-1 truncate text-sm text-cendre">{e?.title ?? ""}</span>
                  <span className="text-sm">{r.partySize} p.</span>
                  <StatusBadge status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
