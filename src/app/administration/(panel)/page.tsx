import Link from "next/link";
import { and, asc, count, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDayAvailability, occupiesSeats } from "@/lib/availability";
import { expireHolds } from "@/lib/reservations";
import { addDays, formatDay, formatEuros, formatTime, todayParis } from "@/lib/time";
import { stripeConfigured, stripeMode } from "@/lib/stripe";
import { emailConfigured } from "@/lib/email";
import { PageTitle, Panel, Stat, StatusBadge, Empty } from "@/components/admin/ui";
import { CoversChart } from "@/components/admin/CoversChart";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ refus?: string }> }) {
  const sp = await searchParams;
  await requireAdmin();
  await expireHolds();
  const s = await getSettings();
  const today = todayParis();
  const monthStart = `${today.slice(0, 8)}01`;

  const [todayRows, [pendingN], [confirmedN], [cancelN], [cashed], upcoming, horizonRows] = await Promise.all([
    db
      .select({ party: schema.reservations.partySize })
      .from(schema.reservations)
      .where(and(eq(schema.reservations.date, today), occupiesSeats())),
    db.select({ n: count() }).from(schema.reservations).where(
      and(gte(schema.reservations.date, today), inArray(schema.reservations.status, ["PENDING_CONFIRMATION", "PENDING_PAYMENT"])),
    ),
    db.select({ n: count() }).from(schema.reservations).where(and(gte(schema.reservations.date, today), eq(schema.reservations.status, "CONFIRMED"))),
    db.select({ n: count() }).from(schema.reservations).where(
      and(inArray(schema.reservations.status, ["CANCELLED", "REFUSED"]), gte(schema.reservations.cancelledAt, sql`now() - interval '30 days'`)),
    ),
    db
      .select({ total: sql<number>`coalesce(sum(${schema.payments.amountCents} - ${schema.payments.refundedCents}),0)::int` })
      .from(schema.payments)
      .where(and(inArray(schema.payments.status, ["PAID", "PARTIALLY_REFUNDED"]), gte(schema.payments.createdAt, sql`${monthStart}::date`))),
    db
      .select({ r: schema.reservations, c: schema.customers, e: schema.events })
      .from(schema.reservations)
      .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
      .leftJoin(schema.events, eq(schema.events.id, schema.reservations.eventId))
      .where(and(gte(schema.reservations.date, today), occupiesSeats()))
      .orderBy(asc(schema.reservations.date), asc(schema.reservations.time))
      .limit(12),
    db
      .select({ date: schema.reservations.date, covers: sql<number>`sum(${schema.reservations.partySize})::int` })
      .from(schema.reservations)
      .where(and(gte(schema.reservations.date, today), lte(schema.reservations.date, addDays(today, 13)), occupiesSeats()))
      .groupBy(schema.reservations.date),
  ]);

  const availToday = await getDayAvailability(today, s, { admin: true });
  const capacityToday = availToday.services.reduce((a, x) => a + (x.closedReason ? 0 : x.capacity), 0);
  const remainingToday = availToday.services.reduce((a, x) => a + x.remaining, 0);
  const coversToday = todayRows.reduce((a, r) => a + r.party, 0);

  const chart: { date: string; covers: number; capacity: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const d = addDays(today, i);
    const a = i === 0 ? availToday : await getDayAvailability(d, s, { admin: true });
    chart.push({
      date: d,
      covers: horizonRows.find((h) => h.date === d)?.covers ?? 0,
      capacity: a.services.reduce((acc, x) => acc + (x.closedReason ? 0 : x.capacity), 0),
    });
  }

  const checklist = [
    { ok: Boolean(s.general.logoMediaId), label: "Téléverser le logo officiel noir et doré", href: "/administration/contenus" },
    { ok: Boolean(s.contact.phone), label: "Renseigner le numéro de téléphone", href: "/administration/parametres" },
    { ok: Boolean(s.contact.email), label: "Renseigner l'e-mail de contact public", href: "/administration/parametres" },
    { ok: Boolean(s.notifications.restaurantEmail || process.env.RESTAURANT_NOTIFICATION_EMAIL), label: "Indiquer l'e-mail qui reçoit les réservations", href: "/administration/parametres" },
    { ok: Boolean(s.legal.companyName && s.legal.director && s.legal.hostName), label: "Compléter les informations légales (raison sociale, directeur de publication, hébergeur)", href: "/administration/parametres" },
    { ok: stripeConfigured(), label: "Configurer Stripe (clés et webhook, voir README)", href: null },
    { ok: emailConfigured(), label: "Configurer l'envoi d'e-mails (SMTP, voir README)", href: null },
  ].filter((c) => !c.ok);

  return (
    <>
      <PageTitle actions={<Link href="/administration/reservations/nouvelle" className="btn-gold">Ajouter une réservation</Link>}>
        Tableau de bord
      </PageTitle>
      {sp.refus && <p role="alert" className="mb-6 text-[#f0a090]">Cette section est réservée au compte propriétaire.</p>}
      {stripeMode() === "test" && (
        <p className="mb-6 border border-or/40 p-3 text-sm text-or-clair">
          Stripe est en mode test : aucun paiement réel n&apos;est encaissé. Passez aux clés « live » avant l&apos;ouverture.
        </p>
      )}
      {checklist.length > 0 && (
        <Panel title="À compléter avant la mise en ligne" className="mb-8">
          <ul className="space-y-1.5 text-sm">
            {checklist.map((c) => (
              <li key={c.label} className="flex gap-2">
                <span aria-hidden className="text-or">○</span>
                {c.href ? <Link href={c.href} className="hover:text-or-clair hover:underline">{c.label}</Link> : <span>{c.label}</span>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Réservations du jour" value={todayRows.length} />
        <Stat label="Couverts réservés aujourd'hui" value={coversToday} hint={capacityToday ? `sur ${capacityToday} places` : "Pas de service aujourd'hui"} />
        <Stat label="Places encore disponibles" value={remainingToday} hint="aujourd'hui, tous services" />
        <Stat label="En attente" value={Number(pendingN?.n ?? 0)} hint="paiement ou confirmation" />
        <Stat label="Confirmées à venir" value={Number(confirmedN?.n ?? 0)} />
        <Stat label="Annulations" value={Number(cancelN?.n ?? 0)} hint="30 derniers jours" />
        <Stat label="Acomptes encaissés" value={formatEuros(Number(cashed?.total ?? 0))} hint="ce mois-ci, nets des remboursements" />
        <Stat label="Services aujourd'hui" value={availToday.services.filter((x) => !x.closedReason).length || "Fermé"} hint={availToday.closedReason} />
      </div>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        <Panel title="Couverts réservés, 14 prochains jours">
          <CoversChart data={chart} />
        </Panel>
        <Panel title="Prochaines réservations" actions={<Link href="/administration/reservations" className="text-sm text-or-clair hover:underline">Tout voir</Link>}>
          {upcoming.length === 0 ? (
            <Empty>Aucune réservation à venir.</Empty>
          ) : (
            <ul className="divide-y divide-anthracite-line">
              {upcoming.map(({ r, c, e }) => (
                <li key={r.id}>
                  <Link href={`/administration/reservations/${r.id}`} className="flex min-h-14 items-center gap-4 py-2 hover:bg-anthracite-light/40">
                    <span className="w-28 shrink-0 text-sm text-cendre">
                      {r.date === today ? "Aujourd'hui" : formatDay(r.date).replace(/ \d{4}$/, "")}
                      <br />
                      <span className="text-creme">{formatTime(r.time)}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {c.firstName} {c.lastName}
                      {e && <span className="block truncate text-xs text-or">{e.title}</span>}
                    </span>
                    <span className="text-sm">{r.partySize} p.</span>
                    <StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
