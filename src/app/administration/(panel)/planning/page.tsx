import Link from "next/link";
import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDayAvailability, occupiesSeats } from "@/lib/availability";
import { eventRemaining } from "@/lib/availability";
import { expireHolds } from "@/lib/reservations";
import { addDays, formatDay, formatTime, isDay, todayParis } from "@/lib/time";
import { PageTitle, Panel, StatusBadge, Empty } from "@/components/admin/ui";

export const metadata = { title: "Planning" };
const WEEK = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default async function PlanningPage({ searchParams }: { searchParams: Promise<{ mois?: string; jour?: string }> }) {
  await requireAdmin();
  await expireHolds();
  const sp = await searchParams;
  const s = await getSettings();
  const today = todayParis();
  const day = sp.jour && isDay(sp.jour) ? sp.jour : today;
  const month = sp.mois && /^\d{4}-\d{2}$/.test(sp.mois) ? sp.mois : day.slice(0, 7);
  const first = `${month}-01`;
  const [yy, mm] = month.split("-").map(Number);
  const last = addDays(new Date(Date.UTC(yy!, mm!, 1)).toISOString().slice(0, 10), -1);
  const prevMonth = addDays(first, -1).slice(0, 7);
  const nextMonth = addDays(last, 1).slice(0, 7);

  const covers = await db
    .select({ date: schema.reservations.date, n: sql<number>`sum(${schema.reservations.partySize})::int` })
    .from(schema.reservations)
    .where(and(gte(schema.reservations.date, first), lte(schema.reservations.date, last), occupiesSeats()))
    .groupBy(schema.reservations.date);
  const monthDays: { d: string; covers: number; capacity: number; closed: boolean }[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const a = await getDayAvailability(d, s, { admin: true });
    const cap = a.services.reduce((acc, x) => acc + (x.closedReason ? 0 : x.capacity), 0);
    monthDays.push({ d, covers: covers.find((c) => c.date === d)?.n ?? 0, capacity: cap, closed: cap === 0 });
  }
  const offset = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;

  const detail = await getDayAvailability(day, s, { admin: true });
  const dayRes = await db
    .select({ r: schema.reservations, c: schema.customers })
    .from(schema.reservations)
    .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
    .where(and(eq(schema.reservations.date, day), occupiesSeats()))
    .orderBy(asc(schema.reservations.time));
  const dayEvents = await db.select().from(schema.events).where(eq(schema.events.date, day));
  const evRemaining = await Promise.all(dayEvents.map((e) => eventRemaining(e)));

  return (
    <>
      <PageTitle>Planning</PageTitle>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Panel
          title={new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(first + "T12:00:00Z"))}
          actions={
            <div className="flex gap-2">
              <Link href={`?mois=${prevMonth}&jour=${day}`} className="btn-outline px-3 py-1.5" aria-label="Mois précédent">‹</Link>
              <Link href={`?jour=${today}`} className="btn-outline px-3 py-1.5">Aujourd&apos;hui</Link>
              <Link href={`?mois=${nextMonth}&jour=${day}`} className="btn-outline px-3 py-1.5" aria-label="Mois suivant">›</Link>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-cendre">
            {WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: offset }, (_, i) => <span key={`o${i}`} />)}
            {monthDays.map((m) => {
              const ratio = m.capacity ? m.covers / m.capacity : 0;
              return (
                <Link
                  key={m.d}
                  href={`?mois=${month}&jour=${m.d}`}
                  aria-current={m.d === day ? "date" : undefined}
                  className={`flex aspect-square flex-col justify-between border p-1.5 text-left transition-colors sm:p-2 ${
                    m.d === day ? "border-or" : "border-anthracite-line hover:border-or/50"
                  } ${m.closed ? "bg-anthracite/30 text-cendre" : ""}`}
                  style={!m.closed && ratio > 0 ? { background: `rgba(201,162,74,${0.08 + Math.min(1, ratio) * 0.42})` } : undefined}
                >
                  <span className={`text-sm ${m.d === today ? "font-semibold text-or-clair" : ""}`}>{Number(m.d.slice(8))}</span>
                  <span className="text-[10px] leading-tight sm:text-xs">{m.closed ? "fermé" : `${m.covers}/${m.capacity}`}</span>
                </Link>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-cendre">Chaque case indique les couverts réservés sur la capacité du jour. Plus la case est dorée, plus le jour est rempli.</p>
        </Panel>

        <div className="space-y-6">
          <Panel
            title={formatDay(day).replace(/^./, (c) => c.toUpperCase())}
            actions={<Link href={`/administration/reservations/nouvelle?date=${day}`} className="btn-gold px-4 py-2">Ajouter</Link>}
          >
            {detail.holiday && <p className="mb-3 text-sm text-or">Jour férié : {detail.holiday}</p>}
            {detail.services.length === 0 ? (
              <p className="text-cendre">{detail.closedReason ?? "Aucun service ce jour-là."}</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {detail.services.map((x) => (
                  <div key={x.name} className="border border-anthracite-line p-4">
                    <p className="font-display text-2xl">{x.name}</p>
                    {x.closedReason ? (
                      <p className="text-sm text-[#f0a090]">{x.closedReason}</p>
                    ) : (
                      <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
                        <dt className="text-cendre">Capacité</dt><dd>{x.capacity} personnes</dd>
                        <dt className="text-cendre">Réservées</dt><dd>{x.booked} personnes</dd>
                        <dt className="text-cendre">Places restantes</dt><dd className="text-or-clair">{x.remaining}</dd>
                      </dl>
                    )}
                    <div className="mt-3 h-1.5 bg-anthracite-line" aria-hidden>
                      <div className="h-full bg-or" style={{ width: `${x.capacity ? Math.min(100, (x.booked / x.capacity) * 100) : 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {dayEvents.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm">
                {dayEvents.map((e, i) => (
                  <li key={e.id}>
                    Événement : <Link href={`/administration/evenements/${e.id}`} className="text-or-clair hover:underline">{e.title}</Link>{" "}
                    à {formatTime(e.startTime)}
                    {evRemaining[i] != null && `, ${evRemaining[i]} place(s) restante(s) sur ${e.capacity}`}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title={`Réservations (${dayRes.reduce((a, x) => a + x.r.partySize, 0)} couverts)`} actions={<Link href={`/administration/reservations/impression?from=${day}&to=${day}`} target="_blank" className="text-sm text-or-clair hover:underline">Imprimer</Link>}>
            {dayRes.length === 0 ? (
              <Empty>Aucune réservation active ce jour-là.</Empty>
            ) : (
              <ul className="divide-y divide-anthracite-line">
                {dayRes.map(({ r, c }) => (
                  <li key={r.id}>
                    <Link href={`/administration/reservations/${r.id}`} className="flex min-h-12 items-center gap-3 py-2 hover:bg-anthracite-light/40">
                      <span className="w-14 shrink-0">{formatTime(r.time)}</span>
                      <span className="flex-1 truncate">{c.lastName.toUpperCase()} {c.firstName}</span>
                      <span className="text-sm">{r.partySize} p.</span>
                      <StatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
