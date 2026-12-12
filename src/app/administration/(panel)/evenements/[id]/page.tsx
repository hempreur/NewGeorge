import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { eventRemaining } from "@/lib/availability";
import { formatDay, formatEuros, formatTime } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { PageTitle, Panel, StatusBadge, Empty } from "@/components/admin/ui";
import { EventForm } from "@/components/admin/EventForm";
import { deleteEventAction } from "../actions";

export const metadata = { title: "Événement" };

export default async function EventAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const sp = await searchParams;
  const ev = Number.isInteger(id) ? (await db.select().from(schema.events).where(eq(schema.events.id, id)))[0] : undefined;
  if (!ev) notFound();
  const participants = await db
    .select({ r: schema.reservations, c: schema.customers })
    .from(schema.reservations)
    .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
    .where(eq(schema.reservations.eventId, id))
    .orderBy(asc(schema.reservations.createdAt));
  const remaining = await eventRemaining(ev);
  const active = participants.filter((p) => ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED", "COMPLETED"].includes(p.r.status));
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/administration/evenements" className="text-cendre hover:text-or-clair">Événements</Link></p>
      <PageTitle actions={<Link href={`/evenements/${ev.slug}`} target="_blank" className="btn-outline">Voir sur le site</Link>}>{ev.title}</PageTitle>
      {sp.ok && <p role="status" className="mb-6 text-or-clair">Événement enregistré.</p>}
      <div className="grid gap-8 xl:grid-cols-[1fr_1fr]">
        <Panel title="Informations"><EventForm ev={ev} /></Panel>
        <div className="space-y-8">
          <Panel
            title={`Participants (${active.reduce((a, p) => a + p.r.partySize, 0)} personnes)`}
            actions={<Link href={`/administration/reservations/export?event=${ev.id}&status=ALL&from=`} prefetch={false} className="text-sm text-or-clair hover:underline">Exporter CSV</Link>}
          >
            <p className="mb-3 text-sm text-cendre">
              {formatDay(ev.date)}, {formatTime(ev.startTime)}.{" "}
              {ev.capacity != null ? `Capacité ${ev.capacity}, ${remaining} place(s) restante(s).` : "Sans capacité propre (capacité du service)."}
              {ev.pricePerPersonCents != null && ` Prix : ${formatEuros(ev.pricePerPersonCents)} / pers.`}
            </p>
            {participants.length === 0 ? (
              <Empty>Aucune réservation pour cet événement.</Empty>
            ) : (
              <ul className="divide-y divide-anthracite-line">
                {participants.map(({ r, c }) => (
                  <li key={r.id}>
                    <Link href={`/administration/reservations/${r.id}`} className="flex min-h-12 items-center gap-3 py-2 hover:bg-anthracite-light/40">
                      <span className="flex-1 truncate">{c.lastName.toUpperCase()} {c.firstName}<span className="block text-xs text-cendre">{c.phone}</span></span>
                      <span className="text-sm">{r.partySize} p.</span>
                      <StatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Supprimer">
            <ActionForm action={deleteEventAction} confirm="Supprimer définitivement cet événement ?">
              <input type="hidden" name="id" value={ev.id} />
              <p className="mb-3 text-sm text-cendre">Possible uniquement sans réservation active. Sinon, décochez « Publié ».</p>
              <Submit className="btn border border-[#a0503f] text-[#f0a090]" pending="…">Supprimer l&apos;événement</Submit>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </>
  );
}
