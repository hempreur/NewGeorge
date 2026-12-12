import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listReservations } from "@/lib/admin-queries";
import { expireHolds, STATUS_LABELS } from "@/lib/reservations";
import { RESERVATION_STATUSES } from "@/db/schema";
import { formatDay, formatEuros, formatTime, todayParis } from "@/lib/time";
import { PageTitle, StatusBadge, Empty } from "@/components/admin/ui";

export const metadata = { title: "Réservations" };
const PAGE = 50;

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  await expireHolds();
  const sp = await searchParams;
  const filters = {
    from: sp.from ?? (sp.q ? undefined : todayParis()),
    to: sp.to,
    status: sp.status ?? (sp.q ? "ALL" : "PENDING_PAYMENT,PENDING_CONFIRMATION,CONFIRMED"),
    q: sp.q,
  };
  const page = Math.max(1, Number(sp.page) || 1);
  const rows = await listReservations(filters, PAGE + 1, (page - 1) * PAGE);
  const more = rows.length > PAGE;
  const list = rows.slice(0, PAGE);
  const qs = new URLSearchParams(Object.entries({ ...filters }).filter(([, v]) => v) as [string, string][]);

  const statusOptions = [
    { v: "PENDING_PAYMENT,PENDING_CONFIRMATION,CONFIRMED", l: "Actives (en attente + confirmées)" },
    { v: "PENDING_CONFIRMATION", l: "À confirmer" },
    { v: "ALL", l: "Tous les statuts" },
    ...RESERVATION_STATUSES.map((s) => ({ v: s, l: STATUS_LABELS[s] })),
  ];

  return (
    <>
      <PageTitle
        actions={
          <>
            <Link href={`/administration/reservations/export?${qs}`} className="btn-outline" prefetch={false}>Exporter en CSV</Link>
            <Link href={`/administration/reservations/impression?${qs}`} className="btn-outline" target="_blank">Imprimer</Link>
            <Link href="/administration/reservations/nouvelle" className="btn-gold">Ajouter</Link>
          </>
        }
      >
        Réservations
      </PageTitle>

      <form className="mb-6 grid gap-3 border border-anthracite-line bg-anthracite/40 p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr_auto]" role="search">
        <div>
          <label htmlFor="q" className="label">Rechercher un client</label>
          <input id="q" name="q" defaultValue={sp.q} placeholder="Nom, e-mail, téléphone, référence" className="field" />
        </div>
        <div>
          <label htmlFor="from" className="label">Du</label>
          <input id="from" name="from" type="date" defaultValue={filters.from} className="field" />
        </div>
        <div>
          <label htmlFor="to" className="label">Au</label>
          <input id="to" name="to" type="date" defaultValue={filters.to} className="field" />
        </div>
        <div>
          <label htmlFor="status" className="label">Statut</label>
          <select id="status" name="status" defaultValue={filters.status} className="field">
            {statusOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-gold">Filtrer</button>
          <Link href="/administration/reservations?from=&status=ALL" className="btn text-cendre">Tout</Link>
        </div>
      </form>

      {list.length === 0 ? (
        <Empty>Aucune réservation ne correspond à ces critères.</Empty>
      ) : (
        <div className="overflow-x-auto border border-anthracite-line">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-anthracite text-left text-cendre">
              <tr>
                <th className="p-3 font-normal">Date</th>
                <th className="p-3 font-normal">Heure</th>
                <th className="p-3 font-normal">Client</th>
                <th className="p-3 font-normal">Pers.</th>
                <th className="p-3 font-normal">Acompte</th>
                <th className="p-3 font-normal">Statut</th>
                <th className="p-3 font-normal">Réf.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-anthracite-line">
              {list.map(({ r, c, e }) => (
                <tr key={r.id} className="hover:bg-anthracite-light/40">
                  <td className="p-3 first-letter:uppercase">{formatDay(r.date).replace(/ \d{4}$/, "")}</td>
                  <td className="p-3">{formatTime(r.time)}</td>
                  <td className="p-3">
                    <Link href={`/administration/reservations/${r.id}`} className="text-creme hover:text-or-clair">
                      {c.lastName.toUpperCase()} {c.firstName}
                    </Link>
                    <span className="block text-xs text-cendre">{c.phone}{e ? ` · ${e.title}` : ""}</span>
                  </td>
                  <td className="p-3">{r.partySize}</td>
                  <td className="p-3">{r.depositPaidCents ? formatEuros(r.depositPaidCents - r.refundedCents) : r.depositDueCents ? <span className="text-cendre">dû {formatEuros(r.depositDueCents)}</span> : "–"}</td>
                  <td className="p-3"><StatusBadge status={r.status} /></td>
                  <td className="p-3 font-mono text-xs text-cendre">{r.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex justify-between text-sm">
        {page > 1 ? <Link href={`?${qs}&page=${page - 1}`} className="text-or-clair">Page précédente</Link> : <span />}
        {more && <Link href={`?${qs}&page=${page + 1}`} className="text-or-clair">Page suivante</Link>}
      </div>
    </>
  );
}
