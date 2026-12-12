import Link from "next/link";
import { asc, desc, gte, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { eventRemaining } from "@/lib/availability";
import { formatDay, formatTime, todayParis } from "@/lib/time";
import { PageTitle, Panel, Empty } from "@/components/admin/ui";
import { EventForm } from "@/components/admin/EventForm";

export const metadata = { title: "Événements" };

export default async function EventsAdmin() {
  await requireAdmin();
  const today = todayParis();
  const [upcoming, past] = await Promise.all([
    db.select().from(schema.events).where(gte(schema.events.date, today)).orderBy(asc(schema.events.date)),
    db.select().from(schema.events).where(lt(schema.events.date, today)).orderBy(desc(schema.events.date)).limit(20),
  ]);
  const rem = await Promise.all(upcoming.map((e) => eventRemaining(e)));
  return (
    <>
      <PageTitle>Événements</PageTitle>
      <div className="grid gap-8 xl:grid-cols-[1fr_1fr]">
        <div className="space-y-8">
          <Panel title="À venir">
            {upcoming.length === 0 ? (
              <Empty>Aucun événement programmé.</Empty>
            ) : (
              <ul className="divide-y divide-anthracite-line">
                {upcoming.map((e, i) => (
                  <li key={e.id}>
                    <Link href={`/administration/evenements/${e.id}`} className="flex min-h-14 items-center gap-4 py-2 hover:bg-anthracite-light/40">
                      <span className="w-40 shrink-0 text-sm text-cendre first-letter:uppercase">{formatDay(e.date).replace(/ \d{4}$/, "")}<br />{formatTime(e.startTime)}</span>
                      <span className="flex-1">{e.title}{!e.published && <span className="ml-2 text-xs text-cendre">(non publié)</span>}</span>
                      <span className="text-sm text-creme-dim">{e.capacity != null ? `${e.capacity - (rem[i] ?? 0)}/${e.capacity}` : "–"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {past.length > 0 && (
            <Panel title="Passés">
              <ul className="space-y-1 text-sm">
                {past.map((e) => (
                  <li key={e.id}><Link href={`/administration/evenements/${e.id}`} className="text-cendre hover:text-or-clair">{e.date} – {e.title}</Link></li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <Panel title="Créer un événement"><EventForm /></Panel>
      </div>
    </>
  );
}
